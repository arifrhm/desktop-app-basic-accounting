import express from 'express'
import cors from 'cors'
import { json, urlencoded } from 'body-parser'
import * as path from 'path'
import * as fs from 'fs'
import { app as electronApp } from 'electron'
import { initDatabase } from './database/init'
import { authRouter } from './api/auth.routes'
import { organizationRouter } from './api/organization.routes'
import { coaRouter } from './api/coa.routes'
import { journalRouter } from './api/journal.routes'
import { budgetRouter } from './api/budget.routes'
import { contactRouter } from './api/contact.routes'
import { departmentRouter } from './api/department.routes'
import { projectRouter } from './api/project.routes'
import { aiRouter } from './api/ai.routes'
import { auditRouter } from './api/audit.routes'
import { reportRouter } from './api/report.routes'

export async function startServer(port: number = 3001): Promise<number> {
  const app = express()

  // Initialize database FIRST
  await initDatabase()

  // Check if production - use electronApp.isPackaged
  const isProduction = process.env.NODE_ENV === 'production' || electronApp.isPackaged

  // In production, serve static files BEFORE everything else
  if (isProduction) {
    const staticPath = path.join(__dirname, '../out')

    console.log('=== Static File Serving ===')
    console.log('__dirname:', __dirname)
    console.log('Static path:', staticPath)
    console.log('isProduction:', isProduction)
    console.log('electronApp.isPackaged:', electronApp.isPackaged)
    console.log('NODE_ENV:', process.env.NODE_ENV)
    console.log('app.getAppPath():', electronApp.getAppPath())
    console.log('app.getPath(userData):', electronApp.getPath('userData'))
    console.log('File exists:', fs.existsSync(staticPath))

    if (fs.existsSync(staticPath)) {
      const files = fs.readdirSync(staticPath)
      console.log('Files in out/:', files)

      // Check if _next exists
      const nextPath = path.join(staticPath, '_next')
      console.log('_next path:', nextPath)
      console.log('_next exists:', fs.existsSync(nextPath))

      if (fs.existsSync(nextPath)) {
        const nextFiles = fs.readdirSync(nextPath)
        console.log('Files in _next/:', nextFiles)

        // Check static subdirectory
        const staticPath2 = path.join(nextPath, 'static')
        console.log('_next/static path:', staticPath2)
        console.log('_next/static exists:', fs.existsSync(staticPath2))

        if (fs.existsSync(staticPath2)) {
          const staticFiles = fs.readdirSync(staticPath2)
          console.log('Files in _next/static/:', staticFiles.slice(0, 5))
        }
      }
    }

    // Serve static files FIRST
    app.use(express.static(staticPath, {
      index: 'index.html',
      maxAge: '1y'
    }))

    // Log all requests for debugging
    app.use((req, res, next) => {
      if (!req.path.startsWith('/api')) {
        console.log('Request:', req.method, req.path, '-> checking if file exists')
        const filePath = path.join(staticPath, req.path)
        console.log('Full file path:', filePath, 'exists:', fs.existsSync(filePath))
      }
      next()
    })
  }

  // CORS and JSON middleware for API routes
  app.use(cors())
  app.use(json())
  app.use(urlencoded({ extended: true }))

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
  })

  // API Routes
  app.use('/api/auth', authRouter)
  app.use('/api/organizations', organizationRouter)
  app.use('/api/coa', coaRouter)
  app.use('/api/journals', journalRouter)
  app.use('/api/budgets', budgetRouter)
  app.use('/api/contacts', contactRouter)
  app.use('/api/departments', departmentRouter)
  app.use('/api/projects', projectRouter)
  app.use('/api/ai', aiRouter)
  app.use('/api/audit', auditRouter)
  app.use('/api/reports', reportRouter)

  // SPA fallback
  if (isProduction) {
    const staticPath = path.join(__dirname, '../out')

    app.use((req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next()
      }

      if (path.extname(req.path)) {
        console.log('404 for file:', req.path)
        return res.status(404).send('Not found')
      }

      console.log('Fallback to index.html for:', req.path)
      res.sendFile(path.join(staticPath, 'index.html'))
    })
  }

  // Error handling middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Error:', err)
    res.status(err.status || 500).json({
      error: {
        message: err.message || 'Internal server error',
        code: err.code || 'INTERNAL_ERROR',
      },
    })
  })

  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', () => {
      console.log(`Server running on port ${port}`)
      resolve(port)
    })

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`Port ${port} is busy, trying ${port + 1}`)
        startServer(port + 1).then(resolve).catch(reject)
      } else {
        reject(err)
      }
    })
  })
}
