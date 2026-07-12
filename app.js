import express from 'express'
import cookieParser from 'cookie-parser'
import swaggerJsdoc from 'swagger-jsdoc'
import swaggerUi from 'swagger-ui-express'
import { errors, isCelebrateError } from 'celebrate'

import announcementsRouter from './src/routes/announcements.routes.js'
import authRouter from './src/routes/auth.routes.js'

const app = express()

app.use(express.json())
app.use(cookieParser())

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Announcements Board API',
      version: '1.0.0',
      description:
        'GoIT Homework #4 — JSON-only REST API for an announcements board ' +
        '(Дошка оголошень) with JWT authentication and refresh tokens. Built ' +
        'with Express 5, Prisma + SQLite, celebrate and Swagger.',
    },
    servers: [{ url: '/', description: 'Current host' }],
  },
  apis: ['./src/routes/*.js'],
})

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))

app.get('/', (req, res) => {
  res.json({
    name: 'Announcements Board API',
    docs: '/api-docs',
    endpoints: '/announcements',
    auth: '/auth',
  })
})

app.use('/auth', authRouter)
app.use('/announcements', announcementsRouter)

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' })
})

app.use(errors())

app.use((err, req, res, next) => {
  if (isCelebrateError(err)) {
    return res.status(400).json({ error: err.message })
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Announcement not found' })
  }

  const status = err.status || err.statusCode || 500
  res.status(status).json({
    error: err.message || 'Internal Server Error',
  })
})

const PORT = process.env.PORT || 3000

const server = app.listen(PORT, () => {
  if (!server.address()) return
  console.log(`Server running at http://localhost:${PORT}`)
  console.log(`Swagger docs at  http://localhost:${PORT}/api-docs`)
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `✖ Port ${PORT} is already in use. Stop the other process or run with a different port, e.g. PORT=3001 npm run dev`,
    )
  } else {
    console.error('✖ Server failed to start:', err)
  }
  process.exit(1)
})

export default app
