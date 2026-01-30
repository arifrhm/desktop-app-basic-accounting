import { getDatabase } from '../database/connection'
import { createAuditLog } from './audit.service'

export interface CreateContactInput {
  contact_type: 'vendor' | 'customer' | 'both'
  name: string
  email?: string
  phone?: string
  address?: string
  city?: string
  country?: string
  tax_id?: string
  website?: string
  notes?: string
  payment_terms?: number
  credit_limit?: number
}

export interface UpdateContactInput {
  contact_type?: 'vendor' | 'customer' | 'both'
  name?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  country?: string
  tax_id?: string
  website?: string
  notes?: string
  payment_terms?: number
  credit_limit?: number
  is_active?: boolean
}

export async function createContact(
  organizationId: number,
  input: CreateContactInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Validate email format if provided
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    throw new Error('Invalid email format')
  }

  // Check email uniqueness if provided
  if (input.email) {
    const existing = db
      .prepare(
        'SELECT id FROM contacts WHERE organization_id = ? AND email = ?'
      )
      .get(organizationId, input.email)

    if (existing) {
      throw new Error('Email already exists in this organization')
    }
  }

  const result = db
    .prepare(
      `
      INSERT INTO contacts (
        organization_id, contact_type, name, email, phone, address,
        city, country, tax_id, website, notes, payment_terms, credit_limit
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      organizationId,
      input.contact_type,
      input.name,
      input.email || null,
      input.phone || null,
      input.address || null,
      input.city || null,
      input.country || null,
      input.tax_id || null,
      input.website || null,
      input.notes || null,
      input.payment_terms || 30,
      input.credit_limit || 0
    )

  const contactId = result.lastInsertRowid as number

  const contact = db
    .prepare('SELECT * FROM contacts WHERE id = ?')
    .get(contactId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'contact',
    entity_id: contactId,
    action: 'create',
    new_value: JSON.stringify(contact),
  })

  return contact
}

export async function getContacts(
  organizationId: number,
  filters: {
    contact_type?: string
    is_active?: boolean
    search?: string
    limit?: number
    offset?: number
  }
): Promise<{ contacts: any[]; total: number }> {
  const db = getDatabase()

  const conditions: string[] = ['organization_id = ?']
  const values: any[] = [organizationId]

  if (filters.contact_type) {
    conditions.push('contact_type = ?')
    values.push(filters.contact_type)
  } else if (filters.contact_type === 'vendor') {
    conditions.push('contact_type IN (?, ?)')
    values.push('vendor', 'both')
  } else if (filters.contact_type === 'customer') {
    conditions.push('contact_type IN (?, ?)')
    values.push('customer', 'both')
  }

  if (filters.is_active !== undefined) {
    conditions.push('is_active = ?')
    values.push(filters.is_active ? 1 : 0)
  }

  if (filters.search) {
    conditions.push('(name LIKE ? OR email LIKE ?)')
    const searchPattern = `%${filters.search}%`
    values.push(searchPattern, searchPattern)
  }

  const whereClause = conditions.join(' AND ')

  const countResult = db
    .prepare(`SELECT COUNT(*) as total FROM contacts WHERE ${whereClause}`)
    .get(...values) as { total: number }

  const limit = filters.limit || 50
  const offset = filters.offset || 0

  const contacts = db
    .prepare(
      `
      SELECT * FROM contacts
      WHERE ${whereClause}
      ORDER BY name
      LIMIT ? OFFSET ?
    `
    )
    .all(...values, limit, offset)

  return {
    contacts,
    total: countResult.total,
  }
}

export async function getContactById(
  contactId: number,
  organizationId: number
): Promise<any> {
  const db = getDatabase()

  const contact = db
    .prepare(
      'SELECT * FROM contacts WHERE id = ? AND organization_id = ?'
    )
    .get(contactId, organizationId)

  if (!contact) {
    throw new Error('Contact not found')
  }

  return contact
}

export async function updateContact(
  contactId: number,
  organizationId: number,
  input: UpdateContactInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  const existing = await getContactById(contactId, organizationId)

  // Validate email format if provided
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    throw new Error('Invalid email format')
  }

  // Check email uniqueness if changing email
  if (input.email && input.email !== existing.email) {
    const duplicate = db
      .prepare(
        'SELECT id FROM contacts WHERE organization_id = ? AND email = ? AND id != ?'
      )
      .get(organizationId, input.email, contactId)

    if (duplicate) {
      throw new Error('Email already exists in this organization')
    }
  }

  const updates: string[] = []
  const values: any[] = []

  if (input.contact_type !== undefined) {
    updates.push('contact_type = ?')
    values.push(input.contact_type)
  }
  if (input.name !== undefined) {
    updates.push('name = ?')
    values.push(input.name)
  }
  if (input.email !== undefined) {
    updates.push('email = ?')
    values.push(input.email)
  }
  if (input.phone !== undefined) {
    updates.push('phone = ?')
    values.push(input.phone)
  }
  if (input.address !== undefined) {
    updates.push('address = ?')
    values.push(input.address)
  }
  if (input.city !== undefined) {
    updates.push('city = ?')
    values.push(input.city)
  }
  if (input.country !== undefined) {
    updates.push('country = ?')
    values.push(input.country)
  }
  if (input.tax_id !== undefined) {
    updates.push('tax_id = ?')
    values.push(input.tax_id)
  }
  if (input.website !== undefined) {
    updates.push('website = ?')
    values.push(input.website)
  }
  if (input.notes !== undefined) {
    updates.push('notes = ?')
    values.push(input.notes)
  }
  if (input.payment_terms !== undefined) {
    updates.push('payment_terms = ?')
    values.push(input.payment_terms)
  }
  if (input.credit_limit !== undefined) {
    updates.push('credit_limit = ?')
    values.push(input.credit_limit)
  }
  if (input.is_active !== undefined) {
    updates.push('is_active = ?')
    values.push(input.is_active ? 1 : 0)
  }

  if (updates.length === 0) {
    return existing
  }

  updates.push('updated_at = ?')
  values.push(new Date().toISOString())
  values.push(contactId)

  db.prepare(
    `UPDATE contacts SET ${updates.join(', ')} WHERE id = ?`
  ).run(...values)

  const updated = await getContactById(contactId, organizationId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'contact',
    entity_id: contactId,
    action: 'update',
    old_value: JSON.stringify(existing),
    new_value: JSON.stringify(updated),
  })

  return updated
}

export async function deleteContact(
  contactId: number,
  organizationId: number,
  userId: number
): Promise<void> {
  const db = getDatabase()

  const contact = await getContactById(contactId, organizationId)

  // Check if contact is used in transactions
  const usedInTransactions = db
    .prepare('SELECT COUNT(*) as count FROM journal_lines WHERE contact_id = ?')
    .get(contactId) as { count: number }

  if (usedInTransactions.count > 0) {
    throw new Error('Cannot delete contact that is used in transactions')
  }

  db.prepare('DELETE FROM contacts WHERE id = ?').run(contactId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'contact',
    entity_id: contactId,
    action: 'delete',
    old_value: JSON.stringify(contact),
  })
}
