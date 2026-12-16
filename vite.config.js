import {api} from './rooms.mjs'
export default {
  plugins:[{
    name:'chess-rooms',
    configureServer(server){if(!process.env.ROOM_SERVER)server.middlewares.use('/api',api())},
    configurePreviewServer(server){server.middlewares.use('/api',api())}
  }],
  server: {proxy:process.env.ROOM_SERVER?{'/api':process.env.ROOM_SERVER}:{}}
}
