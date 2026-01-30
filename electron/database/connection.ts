import Database from 'better-sqlite3'
import { app } from 'electron'
import * as path from 'path'
import * as fs from 'fs'

let db: Database.Database | null = null

export function getDatabasePath(): string {
  // When running in development, use project root
  // When packaged, use userData directory
  const userDataPath = app.getPath('userData')
  const dbDir = path.join(userDataPath, 'database')

  // Ensure database directory exists
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }

  return path.join(dbDir, 'accounting.db')
}

export function getDatabase(): Database.Database {
  if (!db) {
    const dbPath = getDatabasePath()
    console.log('Opening database at:', dbPath)

    db = new Database(dbPath, {
      verbose: process.env.NODE_ENV === 'development' ? console.log : undefined,
    })

    // Enable foreign keys
    db.pragma('foreign_keys = ON')

    // Set journal mode to WAL for better performance
    db.pragma('journal_mode = WAL')
  }

  return db
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}
