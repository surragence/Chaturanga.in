import express from 'express'
import { randomBytes } from 'node:crypto'
import { Chess } from 'chess.js'
import { validControl, newClock, expired, advance } from './clock.js'
import { get, put, BlobPreconditionFailedError } from '@vercel/blob'

const token = () => randomBytes(20).toString('hex')
const rooms = new Map()
const ttl = 6 * 3600 * 1000
const hosted = process.env.VERCEL === '1'
const path = id => `rooms/${id}.json`

async function load(id) {
  if (!hosted) return {room:rooms.get(id)}
  const data = await get(path(id), {access:'private',useCache:false})
  if (!data) return {}
  return {room:await new Response(data.stream).json(),etag:data.blob.etag}
}

async function save(id,room,etag) {
  room.updated=Date.now()
  if (!hosted) return rooms.set(id,room)
  await put(path(id),JSON.stringify(room),{
    access:'private',addRandomSuffix:false,ifMatch:etag,ttlDays:1
  })
}
setInterval(() => {
  for (const [id, room] of rooms) if (Date.now()-room.updated > ttl) rooms.delete(id)
}, 60000).unref()

export function api(publicUrl = () => '') {
  const app = express()
  app.use(express.json({limit:'2kb'}))
  app.post('/room', async (req,res) => {
    res.set('Cache-Control','no-store')
    const fail = (message,status=400) => res.status(status).json({error:message})
    if (!req.is('application/json') || !req.body) return fail('Invalid request')
    const {action,id,key,invite,move,ply,control} = req.body
    if (action==='create') {
      if(control!=null && !validControl(control))return fail('Invalid time control.')
      if (rooms.size>=1000) return fail('Too many active games. Try later.')
      const id=token()
      const room={w:token(),invite:token(),moves:[],control:control || null}
      await save(id,room)
      return res.json({id,key:room.w,invite:room.invite,url:publicUrl(),control:room.control})
    }
    if (typeof id!=='string' || !/^[a-f0-9]{40}$/.test(id)) return fail('Invalid game.')
    const {room,etag}=await load(id)
    if (!room || Date.now()-room.updated>ttl) return fail('Game not found or expired.',404)
    if (action==='join' || action==='preview') {
      if (room.b || room.result || !invite || room.invite!==invite) return fail('This invitation is no longer available.',403)
      if(action==='preview')return res.json({control:room.control})
      room.b=token()
      room.clock=newClock(room.control)
      await save(id,room,etag)
      return res.json({id,key:room.b,control:room.control})
    }
    const side=key===room.w?'w':key && key===room.b?'b':null
    if (!side) return fail('Invalid player key.',403)
    const {moves}=room
    const now=Date.now()
    const flagged=expired(room.clock,now)
    if (!flagged && (action==='move' || action==='resign')) {
      const game=new Chess()
      for (const lan of moves) game.move(lan)
      if(room.result || game.isGameOver()) return fail('Game over.')
      if(action==='resign') room.result=side
      else {
        if (!room.b || ply!==moves.length || game.turn()!==side || typeof move!=='string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) return fail('Move out of turn.')
        try { moves.push(game.move(move).lan) } catch { return fail('Illegal move.') }
      }
      advance(room.clock,action==='move',!!room.result || game.isGameOver(),now)
      await save(id,room,etag)
    }
    res.json({joined:!!room.b,resigned:room.result,flagged:flagged || expired(room.clock),
      clock:room.clock,now:Date.now(),moves:ply===moves.length?undefined:moves})
  })
  app.use((err,req,res,next)=>{
    if(err instanceof BlobPreconditionFailedError)
      return res.status(409).json({error:'Game changed. Please try again.'})
    if(err.status===400 || err.status===413)
      return res.status(err.status).json({error:'Invalid request.'})
    console.error(err.name,err.message)
    res.status(503).json({error:'Game storage unavailable. Try again.'})
  })
  return app
}
