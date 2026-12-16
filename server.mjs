import express from 'express'
import { spawn } from 'node:child_process'
import { api } from './rooms.mjs'

const app=express()
const port=Number(process.env.PORT || 4173)
let url=process.env.PUBLIC_URL || ''
app.use('/api',api(()=>url))
app.use(express.static('dist'))
app.listen(port,process.env.HOST || '127.0.0.1',()=>{
  const address=`http://127.0.0.1:${port}`
  console.log(`Local: ${address}`)
  if(process.env.OPEN_GAME==='1' && process.platform==='darwin') spawn('/usr/bin/open',[address])
  if(!process.argv.includes('--share')) return
  const tunnel=spawn('ssh',['-T','-o','BatchMode=yes','-o','StrictHostKeyChecking=accept-new',
    '-o','ServerAliveInterval=30','-o','ExitOnForwardFailure=yes',
    '-R',`80:127.0.0.1:${port}`,'nokey@localhost.run'])
  tunnel.stdout.on('data',chunk=>{
    const match=String(chunk).match(/https:\/\/[\w-]+(?:\.app)?\.lhr\.life/)
    if(match) {url=match[0]; console.log('Public:',url)}
  })
  tunnel.stderr.pipe(process.stderr)
  tunnel.on('error',()=>console.error('Install OpenSSH to create a public URL.'))
  tunnel.on('exit',()=>{url='';console.log('Sharing ended.')})
  process.on('exit',()=>tunnel.kill())
  for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>process.exit())
})
