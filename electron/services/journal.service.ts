import { getDatabase } from '../database/connection'
import { createAuditLog } from './audit.service'

export interface JournalLineInput {
  account_id: number
  description?: string
  debit_amount: number
  credit_amount: number
  department_id?: number
  project_id?: number
  contact_id?: number
  tax_amount?: number
  tax_rate?: number
}

export interface CreateJournalInput {
  transaction_date: string
  description: string
  reference_number?: string
  journal_type?: 'general' | 'purchase' | 'sales' | 'payment' | 'receipt' | 'adjustment' | 'opening_balance'
  lines: JournalLineInput[]
}

export interface GetJournalsFilters {
  organization_id: number
  status?: string
  journal_type?: string
  start_date?: string
  end_date?: string
  account_id?: number
  department_id?: number
  project_id?: number
  limit?: number
  offset?: number
}

export async function createJournal(
  organizationId: number,
  input: CreateJournalInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Validate lines
  if (!input.lines || input.lines.length < 2) {
    throw new Error('Journal must have at least 2 line items')
  }

  // Validate accounts belong to organization
  const accountIds = input.lines.map((l) => l.account_id)
  const accounts = db
    .prepare(
      `SELECT id, account_name FROM chart_of_accounts
       WHERE id IN (${accountIds.map(() => '?').join(',')})
       AND organization_id = ?`
    )
    .all(...accountIds, organizationId)

  if (accounts.length !== accountIds.length) {
    throw new Error('One or more accounts not found in this organization')
  }

  // Calculate totals
  const totalDebit = input.lines.reduce((sum, l) => sum + l.debit_amount, 0)
  const totalCredit = input.lines.reduce((sum, l) => sum + l.credit_amount, 0)

  // Validate balance
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(
      `Journal must balance. Debit: ${totalDebit}, Credit: ${totalCredit}`
    )
  }

  // Generate document number
  const documentNumber = await generateDocumentNumber(
    organizationId,
    input.journal_type || 'general'
  )

  // Create journal header
  const headerResult = db
    .prepare(
      `
      INSERT INTO journal_headers (
        organization_id, document_number, transaction_date, description,
        reference_number, journal_type, status, created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      organizationId,
      documentNumber,
      input.transaction_date,
      input.description,
      input.reference_number || null,
      input.journal_type || 'general',
      'draft',
      userId
    )

  const journalId = headerResult.lastInsertRowid as number

  // Create journal lines
  for (let i = 0; i < input.lines.length; i++) {
    const line = input.lines[i]
    db.prepare(
      `
      INSERT INTO journal_lines (
        journal_header_id, line_number, account_id, description,
        debit_amount, credit_amount, department_id, project_id,
        contact_id, tax_amount, tax_rate
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      journalId,
      i + 1,
      line.account_id,
      line.description || null,
      line.debit_amount,
      line.credit_amount,
      line.department_id || null,
      line.project_id || null,
      line.contact_id || null,
      line.tax_amount || 0,
      line.tax_rate || 0
    )
  }

  const journal = await getJournalById(journalId, organizationId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'journal_header',
    entity_id: journalId,
    action: 'create',
    new_value: JSON.stringify(journal),
  })

  return journal
}

export async function getJournals(
  filters: GetJournalsFilters
): Promise<{ journals: any[]; total: number }> {
  const db = getDatabase()

  const conditions: string[] = ['jh.organization_id = ?']
  const values: any[] = [filters.organization_id]

  if (filters.status) {
    conditions.push('jh.status = ?')
    values.push(filters.status)
  }

  if (filters.journal_type) {
    conditions.push('jh.journal_type = ?')
    values.push(filters.journal_type)
  }

  if (filters.start_date) {
    conditions.push('jh.transaction_date >= ?')
    values.push(filters.start_date)
  }

  if (filters.end_date) {
    conditions.push('jh.transaction_date <= ?')
    values.push(filters.end_date)
  }

  if (filters.account_id) {
    conditions.push('jl.account_id = ?')
    values.push(filters.account_id)
  }

  if (filters.department_id) {
    conditions.push('jl.department_id = ?')
    values.push(filters.department_id)
  }

  if (filters.project_id) {
    conditions.push('jl.project_id = ?')
    values.push(filters.project_id)
  }

  const whereClause = conditions.join(' AND ')

  // Get total count
  const countResult = db
    .prepare(
      `SELECT COUNT(DISTINCT jh.id) as total
       FROM journal_headers jh
       LEFT JOIN journal_lines jl ON jl.journal_header_id = jh.id
       WHERE ${whereClause}`
    )
    .get(...values) as { total: number }

  // Get paginated results
  const limit = filters.limit || 50
  const offset = filters.offset || 0

  const journals = db
    .prepare(
      `
      SELECT DISTINCT jh.*,
             cb.full_name as created_by_name,
             pb.full_name as posted_by_name
      FROM journal_headers jh
      LEFT JOIN users cb ON cb.id = jh.created_by
      LEFT JOIN users pb ON pb.id = jh.posted_by
      WHERE ${whereClause}
      ORDER BY jh.transaction_date DESC, jh.created_at DESC
      LIMIT ? OFFSET ?
    `
    )
    .all(...values, limit, offset)

  // Get lines for each journal
  for (const journal of journals as any[]) {
    journal.lines = db
      .prepare(
        `
        SELECT jl.*,
               coa.account_number,
               coa.account_name,
               coa.account_type,
               d.name as department_name,
               p.name as project_name,
               c.name as contact_name
        FROM journal_lines jl
        LEFT JOIN chart_of_accounts coa ON coa.id = jl.account_id
        LEFT JOIN departments d ON d.id = jl.department_id
        LEFT JOIN projects p ON p.id = jl.project_id
        LEFT JOIN contacts c ON c.id = jl.contact_id
        WHERE jl.journal_header_id = ?
        ORDER BY jl.line_number
      `
      )
      .all(journal.id)

    journal.total_debit = journal.lines.reduce(
      (sum: number, l: any) => sum + l.debit_amount,
      0
    )
    journal.total_credit = journal.lines.reduce(
      (sum: number, l: any) => sum + l.credit_amount,
      0
    )
  }

  return {
    journals,
    total: countResult.total,
  }
}

export async function getJournalById(
  journalId: number,
  organizationId: number
): Promise<any> {
  const db = getDatabase()

  const journal = db
    .prepare(
      `
      SELECT jh.*,
             cb.full_name as created_by_name,
             pb.full_name as posted_by_name
      FROM journal_headers jh
      LEFT JOIN users cb ON cb.id = jh.created_by
      LEFT JOIN users pb ON pb.id = jh.posted_by
      WHERE jh.id = ? AND jh.organization_id = ?
    `
    )
    .get(journalId, organizationId)

  if (!journal) {
    throw new Error('Journal not found')
  }

  const journalData = journal as any
  journalData.lines = db
    .prepare(
      `
      SELECT jl.*,
             coa.account_number,
             coa.account_name,
             coa.account_type,
             d.name as department_name,
             p.name as project_name,
             c.name as contact_name
      FROM journal_lines jl
      LEFT JOIN chart_of_accounts coa ON coa.id = jl.account_id
      LEFT JOIN departments d ON d.id = jl.department_id
      LEFT JOIN projects p ON p.id = jl.project_id
      LEFT JOIN contacts c ON c.id = jl.contact_id
      WHERE jl.journal_header_id = ?
      ORDER BY jl.line_number
    `
    )
    .all(journalId)

  journalData.total_debit = journalData.lines.reduce(
    (sum: number, l: any) => sum + l.debit_amount,
    0
  )
  journalData.total_credit = journalData.lines.reduce(
    (sum: number, l: any) => sum + l.credit_amount,
    0
  )

  return journalData
}

export async function updateJournal(
  journalId: number,
  organizationId: number,
  input: Partial<CreateJournalInput>,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Get existing journal
  const existing = await getJournalById(journalId, organizationId)

  // Can only update draft journals
  if (existing.status !== 'draft') {
    throw new Error('Can only update journals with draft status')
  }

  // Build update query
  const updates: string[] = []
  const values: any[] = []

  if (input.transaction_date !== undefined) {
    updates.push('transaction_date = ?')
    values.push(input.transaction_date)
  }
  if (input.description !== undefined) {
    updates.push('description = ?')
    values.push(input.description)
  }
  if (input.reference_number !== undefined) {
    updates.push('reference_number = ?')
    values.push(input.reference_number)
  }
  if (input.journal_type !== undefined) {
    updates.push('journal_type = ?')
    values.push(input.journal_type)
  }

  if (updates.length > 0) {
    updates.push('updated_at = ?')
    values.push(new Date().toISOString())
    values.push(journalId)

    db.prepare(
      `UPDATE journal_headers SET ${updates.join(', ')} WHERE id = ?`
    ).run(...values)
  }

  // Update lines if provided
  if (input.lines) {
    // Validate lines
    if (input.lines.length < 2) {
      throw new Error('Journal must have at least 2 line items')
    }

    // Delete existing lines
    db.prepare('DELETE FROM journal_lines WHERE journal_header_id = ?').run(
      journalId
    )

    // Create new lines
    for (let i = 0; i < input.lines.length; i++) {
      const line = input.lines[i]
      db.prepare(
        `
        INSERT INTO journal_lines (
          journal_header_id, line_number, account_id, description,
          debit_amount, credit_amount, department_id, project_id,
          contact_id, tax_amount, tax_rate
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      ).run(
        journalId,
        i + 1,
        line.account_id,
        line.description || null,
        line.debit_amount,
        line.credit_amount,
        line.department_id || null,
        line.project_id || null,
        line.contact_id || null,
        line.tax_amount || 0,
        line.tax_rate || 0
      )
    }
  }

  const updated = await getJournalById(journalId, organizationId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'journal_header',
    entity_id: journalId,
    action: 'update',
    old_value: JSON.stringify(existing),
    new_value: JSON.stringify(updated),
  })

  return updated
}

export async function postJournal(
  journalId: number,
  organizationId: number,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Get journal
  const journal = await getJournalById(journalId, organizationId)

  // Can only post draft journals
  if (journal.status !== 'draft') {
    throw new Error('Can only post journals with draft status')
  }

  // Update journal status
  db.prepare(
    `
    UPDATE journal_headers
    SET status = 'posted', posted_at = ?, posted_by = ?, updated_at = ?
    WHERE id = ?
  `
  ).run(new Date().toISOString(), userId, new Date().toISOString(), journalId)

  const posted = await getJournalById(journalId, organizationId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'journal_header',
    entity_id: journalId,
    action: 'post',
    old_value: JSON.stringify(journal),
    new_value: JSON.stringify(posted),
  })

  return posted
}

export async function reverseJournal(
  journalId: number,
  organizationId: number,
  userId: number,
  reason?: string
): Promise<any> {
  const db = getDatabase()

  // Get original journal
  const original = await getJournalById(journalId, organizationId)

  // Can only reverse posted journals
  if (original.status !== 'posted') {
    throw new Error('Can only reverse posted journals')
  }

  // Generate reversal document number
  const reversalDocumentNumber = `REV-${original.document_number}`

  // Create reversal journal
  const headerResult = db
    .prepare(
      `
      INSERT INTO journal_headers (
        organization_id, document_number, transaction_date, description,
        reference_number, journal_type, status, posted_at, posted_by,
        reversal_of_id, created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      organizationId,
      reversalDocumentNumber,
      new Date().toISOString().split('T')[0],
      `Reversal: ${original.description}${reason ? ` - ${reason}` : ''}`,
      original.document_number,
      'reversal',
      'posted',
      new Date().toISOString(),
      userId,
      journalId,
      userId
    )

  const reversalId = headerResult.lastInsertRowid as number

  // Create reversal lines (swap debit/credit)
  for (const line of original.lines) {
    db.prepare(
      `
      INSERT INTO journal_lines (
        journal_header_id, line_number, account_id, description,
        debit_amount, credit_amount, department_id, project_id,
        contact_id, tax_amount, tax_rate
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      reversalId,
      line.line_number,
      line.account_id,
      `Reversal: ${line.description || ''}`,
      line.credit_amount, // Swapped
      line.debit_amount, // Swapped
      line.department_id,
      line.project_id,
      line.contact_id,
      line.tax_amount,
      line.tax_rate
    )
  }

  const reversal = await getJournalById(reversalId, organizationId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'journal_header',
    entity_id: reversalId,
    action: 'create',
    new_value: JSON.stringify({ ...reversal, original_journal_id: journalId }),
  })

  return reversal
}

export async function deleteJournal(
  journalId: number,
  organizationId: number,
  userId: number
): Promise<void> {
  const db = getDatabase()

  // Get journal
  const journal = await getJournalById(journalId, organizationId)

  // Can only delete draft journals
  if (journal.status !== 'draft') {
    throw new Error('Can only delete journals with draft status')
  }

  // Delete journal (lines will be cascade deleted)
  db.prepare('DELETE FROM journal_headers WHERE id = ?').run(journalId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'journal_header',
    entity_id: journalId,
    action: 'delete',
    old_value: JSON.stringify(journal),
  })
}

export async function getTrialBalance(
  organizationId: number,
  filters: {
    as_of_date?: string
    department_id?: number
    project_id?: number
  }
): Promise<any> {
  const db = getDatabase()

  const conditions: string[] = ['jh.organization_id = ?', "jh.status = 'posted'"]
  const values: any[] = [organizationId]

  if (filters.as_of_date) {
    conditions.push('jh.transaction_date <= ?')
    values.push(filters.as_of_date)
  }

  if (filters.department_id) {
    conditions.push('jl.department_id = ?')
    values.push(filters.department_id)
  }

  if (filters.project_id) {
    conditions.push('jl.project_id = ?')
    values.push(filters.project_id)
  }

  const whereClause = conditions.join(' AND ')

  const balances = db
    .prepare(
      `
      SELECT
        coa.id,
        coa.account_number,
        coa.account_name,
        coa.account_type,
        coa.balance_type,
        COALESCE(SUM(jl.debit_amount), 0) as total_debit,
        COALESCE(SUM(jl.credit_amount), 0) as total_credit
      FROM chart_of_accounts coa
      LEFT JOIN journal_lines jl ON jl.account_id = coa.id
      LEFT JOIN journal_headers jh ON jh.id = jl.journal_header_id
      WHERE coa.organization_id = ?
        AND coa.is_active = 1
        AND (${whereClause} OR jl.id IS NULL)
      GROUP BY coa.id
      HAVING total_debit > 0 OR total_credit > 0
      ORDER BY coa.account_number
    `
    )
    .all(...values)

  // Calculate net balances
  const trialBalance = balances.map((account: any) => {
    let netBalance = 0
    if (account.balance_type === 'debit') {
      netBalance = account.total_debit - account.total_credit
    } else {
      netBalance = account.total_credit - account.total_debit
    }

    return {
      ...account,
      net_balance: Math.abs(netBalance),
      debit_balance: account.balance_type === 'debit' ? Math.abs(netBalance) : 0,
      credit_balance: account.balance_type === 'credit' ? Math.abs(netBalance) : 0,
    }
  })

  // Calculate totals
  const totalDebit = trialBalance.reduce(
    (sum: number, a: any) => sum + a.total_debit,
    0
  )
  const totalCredit = trialBalance.reduce(
    (sum: number, a: any) => sum + a.total_credit,
    0
  )

  return {
    accounts: trialBalance,
    totals: {
      total_debit: totalDebit,
      total_credit: totalCredit,
      is_balanced: Math.abs(totalDebit - totalCredit) < 0.01,
    },
  }
}

async function generateDocumentNumber(
  organizationId: number,
  journalType: string
): Promise<string> {
  const db = getDatabase()

  const prefix = journalType.substring(0, 3).toUpperCase()

  const result = db
    .prepare(
      `
      SELECT COUNT(*) + 1 as next_number
      FROM journal_headers
      WHERE organization_id = ? AND journal_type = ?
        AND transaction_date >= date('now', 'start of year')
    `
    )
    .get(organizationId, journalType) as { next_number: number }

  const year = new Date().getFullYear()
  return `${prefix}-${year}-${String(result.next_number).padStart(6, '0')}`
}
