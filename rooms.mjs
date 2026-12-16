import express from 'express'
import { randomBytes } from 'node:crypto'
import { Chess } from 'chess.js'

const token = () => randomBytes(20).toString('hex')
const rooms = new Map()
const ttl = 6 * 3600 * 1000
setInterval(() => {
  for (const [id, room] of rooms) if (Date.now()-room.updated > ttl) rooms.delete(id)
}, 60000).unref()

export function api(publicUrl = () => '') {
  const app = express()
  app.use(express.json({limit:'2kb'}))
  app.post('/room', (req,res) => {
    res.set('Cache-Control','no-store')
    const fail = (message,status=400) => res.status(status).json({error:message})
    if (!req.is('application/json') || !req.body) return fail('Invalid request')
    const {action,id,key,invite,move,ply} = req.body
    if (action==='create') {
      if (rooms.size>=1000) return fail('Too many active games. Try later.')
      const id=token()
      const room={w:token(),invite:token(),game:new Chess(),moves:[],updated:Date.now()}
      rooms.set(id,room)
      return res.json({id,key:room.w,invite:room.invite,url:publicUrl()})
    }
    const room=rooms.get(id)
    if (!room) return fail('Game not found or expired.',404)
    if (action==='join') {
      if (room.b || room.result || !invite || room.invite!==invite) return fail('This invitation is no longer available.',403)
      room.b=token()
      room.updated=Date.now()
      return res.json({id,key:room.b})
    }
    const side=key===room.w?'w':key && key===room.b?'b':null
    if (!side) return fail('Invalid player key.',403)
    const {game,moves}=room
    if (action==='move' || action==='resign') {
      if(room.result || game.isGameOver()) return fail('Game over.')
      if(action==='resign') room.result=side
      else {
        if (!room.b || ply!==moves.length || game.turn()!==side || typeof move!=='string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) return fail('Move out of turn.')
        try { moves.push(game.move(move).lan) } catch { return fail('Illegal move.') }
      }
      room.updated=Date.now()
    }
    res.json({joined:!!room.b,resigned:room.result,moves:ply===moves.length?undefined:moves})
  })
  return app
}
