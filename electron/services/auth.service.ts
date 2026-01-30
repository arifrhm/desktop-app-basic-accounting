import { getDatabase } from '../database/connection'
import { verifyPassword } from '../database/init'
import { createAuditLog } from './audit.service'
import crypto from 'crypto'

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  email: string
  password: string
  full_name: string
}

export interface Session {
  id: string
  user_id: number
  organization_id?: number
  device_info?: string
  ip_address?: string
  expires_at: string
}

export interface JWTPayload {
  userId: number
  email: string
  organizationId?: number
  role?: string
}

export async function register(input: RegisterInput): Promise<any> {
  const db = getDatabase()

  // Check if email already exists
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(input.email)

  if (existing) {
    throw new Error('Email already registered')
  }

  // Create user
  const result = db
    .prepare(
      `
      INSERT INTO users (email, password_hash, full_name, is_super_admin, status)
      VALUES (?, ?, ?, ?, ?)
    `
    )
    .run(
      input.email,
      hashPassword(input.password),
      input.full_name,
      0,
      'active'
    )

  const user = db
    .prepare('SELECT id, email, full_name, is_super_admin, status FROM users WHERE id = ?')
    .get(result.lastInsertRowid) as any

  // Create audit log
  await createAuditLog({
    user_id: user.id,
    entity_type: 'user',
    entity_id: user.id,
    action: 'create',
    new_value: JSON.stringify(user),
  })

  return user
}

export async function login(input: LoginInput): Promise<any> {
  const db = getDatabase()

  // Find user by email
  const user = db
    .prepare(
      'SELECT * FROM users WHERE email = ? AND status = ?'
    )
    .get(input.email, 'active') as any

  if (!user) {
    throw new Error('Invalid credentials')
  }

  // Verify password
  if (!verifyPassword(input.password, user.password_hash)) {
    throw new Error('Invalid credentials')
  }

  // Update last login
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    user.id
  )

  // Get user's organizations (if any)
  const orgs = db
    .prepare(
      `
      SELECT ou.*, o.name as organization_name, o.currency
      FROM organization_users ou
      JOIN organizations o ON o.id = ou.organization_id
      WHERE ou.user_id = ? AND ou.status = ?
    `
    )
    .all(user.id, 'active') as any[]

  // Create session
  const sessionId = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days

  db.prepare(
    `
    INSERT INTO sessions (id, user_id, organization_id, expires_at)
    VALUES (?, ?, ?, ?)
  `
  ).run(sessionId, user.id, orgs.length > 0 ? orgs[0].organization_id : null, expiresAt)

  // Create audit log
  await createAuditLog({
    user_id: user.id,
    entity_type: 'user',
    entity_id: user.id,
    action: 'create',
    new_value: JSON.stringify({ action: 'login' }),
  })

  return {
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      is_super_admin: user.is_super_admin,
    },
    session_id: sessionId,
    organizations: orgs,
    current_organization: orgs.length > 0 ? orgs[0] : null,
  }
}

export async function logout(sessionId: string): Promise<void> {
  const db = getDatabase()
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId)
}

export async function getSession(sessionId: string): Promise<any> {
  const db = getDatabase()

  const session = db
    .prepare(
      `
      SELECT s.*, u.id as user_id, u.email, u.full_name, u.is_super_admin
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?
    `
    )
    .get(sessionId, new Date().toISOString()) as any

  if (!session) {
    return null
  }

  // Get user's organization role if applicable
  let organizationRole = null
  if (session.organization_id) {
    const orgUser = db
      .prepare(
        'SELECT role FROM organization_users WHERE organization_id = ? AND user_id = ?'
      )
      .get(session.organization_id, session.user_id) as any
    organizationRole = orgUser?.role
  }

  return {
    user: {
      id: session.user_id,
      email: session.email,
      full_name: session.full_name,
      is_super_admin: session.is_super_admin,
    },
    organization_id: session.organization_id,
    role: organizationRole,
  }
}

export async function switchOrganization(
  sessionId: string,
  organizationId: number
): Promise<any> {
  const db = getDatabase()

  // Verify user has access to this organization
  const orgUser = db
    .prepare(
      `
      SELECT ou.*, o.name as organization_name, o.currency
      FROM organization_users ou
      JOIN organizations o ON o.id = ou.organization_id
      WHERE ou.organization_id = ? AND ou.user_id = ? AND ou.status = ?
    `
    )
    .get(organizationId, await getUserIdBySession(sessionId), 'active') as any

  if (!orgUser) {
    throw new Error('Organization not found or access denied')
  }

  // Update session
  db.prepare('UPDATE sessions SET organization_id = ? WHERE id = ?').run(
    organizationId,
    sessionId
  )

  return {
    id: orgUser.organization_id,
    name: orgUser.organization_name,
    currency: orgUser.currency,
    role: orgUser.role,
  }
}

async function getUserIdBySession(sessionId: string): Promise<number> {
  const db = getDatabase()
  const session = db
    .prepare('SELECT user_id FROM sessions WHERE id = ?')
    .get(sessionId) as any

  if (!session) {
    throw new Error('Invalid session')
  }

  return session.user_id
}

function hashPassword(password: string): string {
  const crypto = require('crypto')
  return crypto
    .createHash('sha256')
    .update(password + 'accounting_salt_2024')
    .digest('hex')
}
