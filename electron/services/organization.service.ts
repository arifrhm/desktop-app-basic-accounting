import { getDatabase } from '../database/connection'
import { createAuditLog } from './audit.service'

export interface CreateOrganizationInput {
  name: string
  legal_name: string
  city: string
  country: string
  currency: string
  fiscal_year_start_month: number
  address?: string
  phone?: string
  email?: string
  tax_id?: string
}

export interface UpdateOrganizationInput {
  name?: string
  legal_name?: string
  city?: string
  country?: string
  currency?: string
  fiscal_year_start_month?: number
  address?: string
  phone?: string
  email?: string
  tax_id?: string
  status?: string
}

export async function createOrganization(
  input: CreateOrganizationInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Validate currency format (ISO 4217 - 3 characters)
  if (!/^[A-Z]{3}$/.test(input.currency)) {
    throw new Error('Currency must be a valid ISO 4217 code (3 characters)')
  }

  // Validate fiscal year start month
  if (input.fiscal_year_start_month < 1 || input.fiscal_year_start_month > 12) {
    throw new Error('Fiscal year start month must be between 1 and 12')
  }

  const result = db
    .prepare(
      `
      INSERT INTO organizations (
        name, legal_name, city, country, currency,
        fiscal_year_start_month, address, phone, email, tax_id, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      input.name,
      input.legal_name,
      input.city,
      input.country,
      input.currency.toUpperCase(),
      input.fiscal_year_start_month,
      input.address || null,
      input.phone || null,
      input.email || null,
      input.tax_id || null,
      'active'
    )

  const organizationId = result.lastInsertRowid as number

  // Add creator as admin
  await addUserToOrganization(organizationId, userId, 'admin', userId)

  // Get the created organization
  const organization = db
    .prepare('SELECT * FROM organizations WHERE id = ?')
    .get(organizationId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'organization',
    entity_id: organizationId,
    action: 'create',
    new_value: JSON.stringify(organization),
  })

  return organization
}

export async function getOrganizations(userId: number): Promise<any[]> {
  const db = getDatabase()

  const organizations = db
    .prepare(
      `
      SELECT DISTINCT o.*,
        CASE WHEN u.is_super_admin = 1 THEN 1 ELSE 0 END as is_owner
      FROM organizations o
      LEFT JOIN organization_users ou ON ou.organization_id = o.id
      LEFT JOIN users u ON u.id = ?
      WHERE u.is_super_admin = 1 OR ou.user_id = ?
      ORDER BY o.name
    `
    )
    .all(userId, userId)

  return organizations
}

export async function getOrganizationById(
  organizationId: number,
  userId: number
): Promise<any> {
  const db = getDatabase()

  const organization = db
    .prepare(
      `
      SELECT o.*,
        CASE WHEN u.is_super_admin = 1 THEN 1 ELSE 0 END as is_owner,
        ou.role as user_role
      FROM organizations o
      LEFT JOIN organization_users ou ON ou.organization_id = o.id AND ou.user_id = ?
      LEFT JOIN users u ON u.id = ?
      WHERE o.id = ? AND (u.is_super_admin = 1 OR ou.user_id = ?)
    `
    )
    .get(userId, userId, organizationId, userId)

  if (!organization) {
    throw new Error('Organization not found')
  }

  return organization
}

export async function updateOrganization(
  organizationId: number,
  input: UpdateOrganizationInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Get existing organization
  const existing = await getOrganizationById(organizationId, userId)

  // Build update query dynamically
  const updates: string[] = []
  const values: any[] = []

  if (input.name !== undefined) {
    updates.push('name = ?')
    values.push(input.name)
  }
  if (input.legal_name !== undefined) {
    updates.push('legal_name = ?')
    values.push(input.legal_name)
  }
  if (input.city !== undefined) {
    updates.push('city = ?')
    values.push(input.city)
  }
  if (input.country !== undefined) {
    updates.push('country = ?')
    values.push(input.country)
  }
  if (input.currency !== undefined) {
    if (!/^[A-Z]{3}$/.test(input.currency)) {
      throw new Error('Currency must be a valid ISO 4217 code (3 characters)')
    }
    updates.push('currency = ?')
    values.push(input.currency.toUpperCase())
  }
  if (input.fiscal_year_start_month !== undefined) {
    if (input.fiscal_year_start_month < 1 || input.fiscal_year_start_month > 12) {
      throw new Error('Fiscal year start month must be between 1 and 12')
    }
    updates.push('fiscal_year_start_month = ?')
    values.push(input.fiscal_year_start_month)
  }
  if (input.address !== undefined) {
    updates.push('address = ?')
    values.push(input.address)
  }
  if (input.phone !== undefined) {
    updates.push('phone = ?')
    values.push(input.phone)
  }
  if (input.email !== undefined) {
    updates.push('email = ?')
    values.push(input.email)
  }
  if (input.tax_id !== undefined) {
    updates.push('tax_id = ?')
    values.push(input.tax_id)
  }
  if (input.status !== undefined) {
    updates.push('status = ?')
    values.push(input.status)
  }

  if (updates.length === 0) {
    return existing
  }

  updates.push('updated_at = ?')
  values.push(new Date().toISOString())
  values.push(organizationId)

  db.prepare(
    `UPDATE organizations SET ${updates.join(', ')} WHERE id = ?`
  ).run(...values)

  const updated = await getOrganizationById(organizationId, userId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'organization',
    entity_id: organizationId,
    action: 'update',
    old_value: JSON.stringify(existing),
    new_value: JSON.stringify(updated),
  })

  return updated
}

export async function addUserToOrganization(
  organizationId: number,
  userId: number,
  role: 'admin' | 'user' | 'viewer',
  inviterId: number
): Promise<any> {
  const db = getDatabase()

  // Check if user is already in organization
  const existing = db
    .prepare(
      'SELECT * FROM organization_users WHERE organization_id = ? AND user_id = ?'
    )
    .get(organizationId, userId)

  if (existing) {
    // Update status if pending/rejected
    if ((existing as any).status !== 'active') {
      db.prepare(
        `
        UPDATE organization_users
        SET status = 'active', role = ?, joined_at = ?, updated_at = ?
        WHERE organization_id = ? AND user_id = ?
      `
      ).run(role, new Date().toISOString(), new Date().toISOString(), organizationId, userId)
    }
    return existing
  }

  const result = db
    .prepare(
      `
      INSERT INTO organization_users (
        organization_id, user_id, role, status, invited_by, joined_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `
    )
    .run(organizationId, userId, role, 'active', inviterId, new Date().toISOString())

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: inviterId,
    entity_type: 'organization_user',
    entity_id: result.lastInsertRowid as number,
    action: 'create',
    new_value: JSON.stringify({ organizationId, userId, role }),
  })

  return result
}

export async function requestJoinOrganization(
  organizationId: number,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Check if organization exists
  const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(organizationId)
  if (!org) {
    throw new Error('Organization not found')
  }

  // Check if already requested or member
  const existing = db
    .prepare(
      'SELECT * FROM organization_users WHERE organization_id = ? AND user_id = ?'
    )
    .get(organizationId, userId)

  if (existing) {
    throw new Error('Already a member or request pending')
  }

  const result = db
    .prepare(
      `
      INSERT INTO organization_users (organization_id, user_id, role, status)
      VALUES (?, ?, ?, ?)
    `
    )
    .run(organizationId, userId, 'viewer', 'pending')

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'organization_user',
    entity_id: result.lastInsertRowid as number,
    action: 'create',
    new_value: JSON.stringify({ organizationId, userId, status: 'pending' }),
  })

  return result
}

export async function respondToJoinRequest(
  organizationId: number,
  requestUserId: number,
  action: 'approve' | 'reject',
  responderId: number,
  role?: 'admin' | 'user' | 'viewer'
): Promise<any> {
  const db = getDatabase()

  const orgUser = db
    .prepare(
      'SELECT * FROM organization_users WHERE organization_id = ? AND user_id = ?'
    )
    .get(organizationId, requestUserId) as any

  if (!orgUser || orgUser.status !== 'pending') {
    throw new Error('Request not found')
  }

  const status = action === 'approve' ? 'active' : 'rejected'

  db.prepare(
    `
    UPDATE organization_users
    SET status = ?, role = ?, joined_at = ?, updated_at = ?
    WHERE organization_id = ? AND user_id = ?
  `
  ).run(
    status,
    action === 'approve' ? (role || 'viewer') : orgUser.role,
    action === 'approve' ? new Date().toISOString() : null,
    new Date().toISOString(),
    organizationId,
    requestUserId
  )

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: responderId,
    entity_type: 'organization_user',
    entity_id: orgUser.id,
    action: action === 'approve' ? 'approve' : 'reject',
    old_value: JSON.stringify(orgUser),
    new_value: JSON.stringify({ status, role }),
  })

  return { ...orgUser, status, role: action === 'approve' ? (role || 'viewer') : orgUser.role }
}

export async function getOrganizationUsers(
  organizationId: number,
  includePending: boolean = false
): Promise<any[]> {
  const db = getDatabase()

  const statusFilter = includePending
    ? "IN ('active', 'pending')"
    : "= 'active'"

  const users = db
    .prepare(
      `
      SELECT u.id, u.email, u.full_name, u.avatar_url,
             ou.role, ou.status, ou.joined_at, ou.created_at
      FROM users u
      JOIN organization_users ou ON ou.user_id = u.id
      WHERE ou.organization_id = ? AND ou.status ${statusFilter}
      ORDER BY ou.created_at DESC
    `
    )
    .all(organizationId)

  return users
}

export async function removeUserFromOrganization(
  organizationId: number,
  userId: number,
  removerId: number
): Promise<void> {
  const db = getDatabase()

  db.prepare(
    'DELETE FROM organization_users WHERE organization_id = ? AND user_id = ?'
  ).run(organizationId, userId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: removerId,
    entity_type: 'organization_user',
    entity_id: userId,
    action: 'delete',
    old_value: JSON.stringify({ organizationId, userId }),
  })
}
