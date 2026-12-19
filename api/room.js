import express from 'express'
import { api } from '../rooms.mjs'

const app = express()
app.use('/api', api())
export default app
