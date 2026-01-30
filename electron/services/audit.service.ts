import { getDatabase } from '../database/connection'

export interface CreateAuditLogInput {
  organization_id?: number
  user_id?: number
  entity_type: string
  entity_id: number
  action: 'create' | 'update' | 'delete' | 'post' | 'approve' | 'reject'
  old_value?: string
  new_value?: string
  ip_address?: string
  user_agent?: string
  changes?: string
}

export async function createAuditLog(input: CreateAuditLogInput): Promise<number> {
  const db = getDatabase()

  const result = db
    .prepare(
      `
      INSERT INTO audit_logs (
        organization_id, user_id, entity_type, entity_id, action,
        old_value, new_value, ip_address, user_agent, changes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      input.organization_id || null,
      input.user_id || null,
      input.entity_type,
      input.entity_id,
      input.action,
      input.old_value || null,
      input.new_value || null,
      input.ip_address || null,
      input.user_agent || null,
      input.changes || null
    )

  return result.lastInsertRowid as number
}

export interface GetAuditLogsFilters {
  organization_id?: number
  user_id?: number
  entity_type?: string
  entity_id?: number
  action?: string
  start_date?: string
  end_date?: string
  limit?: number
  offset?: number
}

export async function getAuditLogs(filters: GetAuditLogsFilters): Promise<{
  logs: any[]
  total: number
}> {
  const db = getDatabase()

  const conditions: string[] = []
  const values: any[] = []

  if (filters.organization_id) {
    conditions.push('al.organization_id = ?')
    values.push(filters.organization_id)
  }

  if (filters.user_id) {
    conditions.push('al.user_id = ?')
    values.push(filters.user_id)
  }

  if (filters.entity_type) {
    conditions.push('al.entity_type = ?')
    values.push(filters.entity_type)
  }

  if (filters.entity_id) {
    conditions.push('al.entity_id = ?')
    values.push(filters.entity_id)
  }

  if (filters.action) {
    conditions.push('al.action = ?')
    values.push(filters.action)
  }

  if (filters.start_date) {
    conditions.push('al.created_at >= ?')
    values.push(filters.start_date)
  }

  if (filters.end_date) {
    conditions.push('al.created_at <= ?')
    values.push(filters.end_date)
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  // Get total count
  const countResult = db
    .prepare(
      `SELECT COUNT(*) as total FROM audit_logs al ${whereClause}`
    )
    .get(...values) as { total: number }

  // Get paginated results
  const limit = filters.limit || 50
  const offset = filters.offset || 0

  const logs = db
    .prepare(
      `
      SELECT al.*,
             u.email as user_email,
             u.full_name as user_name
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      ${whereClause}
      ORDER BY al.created_at DESC
      LIMIT ? OFFSET ?
    `
    )
    .all(...values, limit, offset)

  return {
    logs,
    total: countResult.total,
  }
}

export async function getAuditLogById(logId: number): Promise<any> {
  const db = getDatabase()

  const log = db
    .prepare(
      `
      SELECT al.*,
             u.email as user_email,
             u.full_name as user_name
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      WHERE al.id = ?
    `
    )
    .get(logId)

  return log
}
