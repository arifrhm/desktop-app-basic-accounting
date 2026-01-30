import { getDatabase } from '../database/connection'
import { createAuditLog } from './audit.service'

export interface BudgetLineInput {
  account_id: number
  department_id?: number
  project_id?: number
  budgeted_amount: number
  notes?: string
}

export interface CreateBudgetInput {
  name: string
  description?: string
  fiscal_year: number
  start_date: string
  end_date: string
  lines: BudgetLineInput[]
}

export async function createBudget(
  organizationId: number,
  input: CreateBudgetInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  if (!input.lines || input.lines.length === 0) {
    throw new Error('Budget must have at least one line item')
  }

  // Validate budget amounts - must be greater than 0
  for (const line of input.lines) {
    if (!line.budgeted_amount || line.budgeted_amount <= 0) {
      throw new Error('Budget amount must be greater than 0 for all lines')
    }
  }

  // Validate accounts belong to organization
  const accountIds = input.lines.map((l) => l.account_id)
  const accounts = db
    .prepare(
      `SELECT id FROM chart_of_accounts
       WHERE id IN (${accountIds.map(() => '?').join(',')})
       AND organization_id = ?`
    )
    .all(...accountIds, organizationId)

  if (accounts.length !== accountIds.length) {
    throw new Error('One or more accounts not found in this organization')
  }

  const result = db
    .prepare(
      `
      INSERT INTO budgets (
        organization_id, name, description, fiscal_year,
        start_date, end_date, status, created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      organizationId,
      input.name,
      input.description || null,
      input.fiscal_year,
      input.start_date,
      input.end_date,
      'draft',
      userId
    )

  const budgetId = result.lastInsertRowid as number

  // Create budget lines
  for (const line of input.lines) {
    db.prepare(
      `
      INSERT INTO budget_lines (
        budget_id, account_id, department_id, project_id,
        budgeted_amount, notes
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `
    ).run(
      budgetId,
      line.account_id,
      line.department_id || null,
      line.project_id || null,
      line.budgeted_amount,
      line.notes || null
    )
  }

  const budget = await getBudgetById(budgetId, organizationId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'budget',
    entity_id: budgetId,
    action: 'create',
    new_value: JSON.stringify(budget),
  })

  return budget
}

export async function getBudgets(
  organizationId: number,
  filters: {
    fiscal_year?: number
    status?: string
    limit?: number
    offset?: number
  }
): Promise<{ budgets: any[]; total: number }> {
  const db = getDatabase()

  const conditions: string[] = ['b.organization_id = ?']
  const values: any[] = [organizationId]

  if (filters.fiscal_year) {
    conditions.push('b.fiscal_year = ?')
    values.push(filters.fiscal_year)
  }

  if (filters.status) {
    conditions.push('b.status = ?')
    values.push(filters.status)
  }

  const whereClause = conditions.join(' AND ')

  const countResult = db
    .prepare(`SELECT COUNT(*) as total FROM budgets b WHERE ${whereClause}`)
    .get(...values) as { total: number }

  const limit = filters.limit || 50
  const offset = filters.offset || 0

  // Get basic budget info first
  const budgets = db
    .prepare(
      `
      SELECT b.id, b.organization_id, b.name, b.description, b.fiscal_year,
             b.start_date, b.end_date, b.status, b.created_by, b.approved_by, b.approved_at,
             b.created_at, b.updated_at,
             cb.full_name as created_by_name,
             ab.full_name as approved_by_name
      FROM budgets b
      LEFT JOIN users cb ON cb.id = b.created_by
      LEFT JOIN users ab ON ab.id = b.approved_by
      WHERE ${whereClause}
      ORDER BY b.fiscal_year DESC, b.created_at DESC
      LIMIT ? OFFSET ?
    `
    )
    .all(...values, limit, offset) as any[]

  // Add totals for each budget
  for (const budget of budgets) {
    // Get total budgeted from lines
    const budgeted = db
      .prepare(
        `
        SELECT COALESCE(SUM(budgeted_amount), 0) as total
        FROM budget_lines
        WHERE budget_id = ?
        `
      )
      .get(budget.id) as { total: number }

    budget.total_budgeted = budgeted.total

    // Get total actual from journal lines
    const actual = db
      .prepare(
        `
        SELECT COALESCE(SUM(
          CASE
            WHEN jl.debit_amount > jl.credit_amount
            THEN jl.debit_amount - jl.credit_amount
            ELSE 0
          END
        ), 0) as actual
        FROM budget_lines bl
        JOIN journal_lines jl ON jl.account_id = bl.account_id
        JOIN journal_headers jh ON jh.id = jl.journal_header_id
        WHERE bl.budget_id = ?
          AND jh.organization_id = ?
          AND jh.status = 'posted'
        `
      )
      .get(budget.id, organizationId) as { actual: number }

    budget.total_actual = Math.abs(actual.actual)
  }

  return {
    budgets,
    total: countResult.total,
  }
}

export async function getBudgetById(
  budgetId: number,
  organizationId: number
): Promise<any> {
  const db = getDatabase()

  const budget = db
    .prepare(
      `
      SELECT b.*,
             cb.full_name as created_by_name,
             ab.full_name as approved_by_name
      FROM budgets b
      LEFT JOIN users cb ON cb.id = b.created_by
      LEFT JOIN users ab ON ab.id = b.approved_by
      WHERE b.id = ? AND b.organization_id = ?
    `
    )
    .get(budgetId, organizationId)

  if (!budget) {
    throw new Error('Budget not found')
  }

  const budgetData = budget as any
  budgetData.lines = db
    .prepare(
      `
      SELECT bl.*,
             coa.account_number,
             coa.account_name,
             coa.account_type,
             d.name as department_name,
             p.name as project_name
      FROM budget_lines bl
      LEFT JOIN chart_of_accounts coa ON coa.id = bl.account_id
      LEFT JOIN departments d ON d.id = bl.department_id
      LEFT JOIN projects p ON p.id = bl.project_id
      WHERE bl.budget_id = ?
      ORDER BY coa.account_number
    `
    )
    .all(budgetId) as any[]

  budgetData.total_budgeted = budgetData.lines.reduce(
    (sum: number, l: any) => sum + l.budgeted_amount,
    0
  )
  budgetData.total_actual = budgetData.lines.reduce(
    (sum: number, l: any) => sum + (l.actual_amount || 0),
    0
  )
  budgetData.total_variance = budgetData.lines.reduce(
    (sum: number, l: any) => sum + (l.variance || 0),
    0
  )

  return budgetData
}

export async function updateBudget(
  budgetId: number,
  organizationId: number,
  input: Partial<CreateBudgetInput>,
  userId: number
): Promise<any> {
  const db = getDatabase()

  const existing = await getBudgetById(budgetId, organizationId)

  if (existing.status !== 'draft') {
    throw new Error('Can only update draft budgets')
  }

  const updates: string[] = []
  const values: any[] = []

  if (input.name !== undefined) {
    updates.push('name = ?')
    values.push(input.name)
  }
  if (input.description !== undefined) {
    updates.push('description = ?')
    values.push(input.description)
  }
  if (input.fiscal_year !== undefined) {
    updates.push('fiscal_year = ?')
    values.push(input.fiscal_year)
  }
  if (input.start_date !== undefined) {
    updates.push('start_date = ?')
    values.push(input.start_date)
  }
  if (input.end_date !== undefined) {
    updates.push('end_date = ?')
    values.push(input.end_date)
  }

  if (updates.length > 0) {
    updates.push('updated_at = ?')
    values.push(new Date().toISOString())
    values.push(budgetId)

    db.prepare(`UPDATE budgets SET ${updates.join(', ')} WHERE id = ?`).run(
      ...values
    )
  }

  if (input.lines) {
    // Validate budget amounts - must be greater than 0
    for (const line of input.lines) {
      if (!line.budgeted_amount || line.budgeted_amount <= 0) {
        throw new Error('Budget amount must be greater than 0 for all lines')
      }
    }

    db.prepare('DELETE FROM budget_lines WHERE budget_id = ?').run(budgetId)

    for (const line of input.lines) {
      db.prepare(
        `
        INSERT INTO budget_lines (
          budget_id, account_id, department_id, project_id,
          budgeted_amount, notes
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `
      ).run(
        budgetId,
        line.account_id,
        line.department_id || null,
        line.project_id || null,
        line.budgeted_amount,
        line.notes || null
      )
    }
  }

  const updated = await getBudgetById(budgetId, organizationId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'budget',
    entity_id: budgetId,
    action: 'update',
    old_value: JSON.stringify(existing),
    new_value: JSON.stringify(updated),
  })

  return updated
}

export async function activateBudget(
  budgetId: number,
  organizationId: number,
  userId: number
): Promise<any> {
  const db = getDatabase()

  const budget = await getBudgetById(budgetId, organizationId)

  if (budget.status !== 'draft') {
    throw new Error('Can only activate draft budgets')
  }

  db.prepare(
    `
    UPDATE budgets
    SET status = 'active', approved_by = ?, approved_at = ?, updated_at = ?
    WHERE id = ?
  `
  ).run(userId, new Date().toISOString(), new Date().toISOString(), budgetId)

  const activated = await getBudgetById(budgetId, organizationId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'budget',
    entity_id: budgetId,
    action: 'approve',
    old_value: JSON.stringify(budget),
    new_value: JSON.stringify(activated),
  })

  return activated
}

export async function deleteBudget(
  budgetId: number,
  organizationId: number,
  userId: number
): Promise<void> {
  const db = getDatabase()

  const budget = await getBudgetById(budgetId, organizationId)

  if (budget.status !== 'draft') {
    throw new Error('Can only delete draft budgets')
  }

  db.prepare('DELETE FROM budgets WHERE id = ?').run(budgetId)

  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'budget',
    entity_id: budgetId,
    action: 'delete',
    old_value: JSON.stringify(budget),
  })
}

export async function getBudgetVsActual(
  budgetId: number,
  organizationId: number,
  asOfDate?: string
): Promise<any> {
  const db = getDatabase()

  const budget = await getBudgetById(budgetId, organizationId)

  for (const line of budget.lines) {
    // Calculate actual spending from journals
    const dateFilter = asOfDate
      ? `AND jh.transaction_date <= '${asOfDate}'`
      : ''

    const actual = db
      .prepare(
        `
        SELECT COALESCE(SUM(jl.debit_amount - jl.credit_amount), 0) as actual
        FROM journal_lines jl
        JOIN journal_headers jh ON jh.id = jl.journal_header_id
        WHERE jl.account_id = ?
          AND jh.organization_id = ?
          AND jh.status = 'posted'
          ${dateFilter}
      `
      )
      .get(line.account_id, organizationId) as { actual: number }

    line.actual_amount = Math.abs(actual.actual)

    // Calculate variance
    line.variance = line.budgeted_amount - line.actual_amount
    line.variance_percentage =
      line.budgeted_amount > 0
        ? (line.variance / line.budgeted_amount) * 100
        : 0
  }

  // Update totals
  budget.total_actual = budget.lines.reduce(
    (sum: number, l: any) => sum + l.actual_amount,
    0
  )
  budget.total_variance = budget.lines.reduce(
    (sum: number, l: any) => sum + l.variance,
    0
  )
  budget.total_variance_percentage =
    budget.total_budgeted > 0
      ? (budget.total_variance / budget.total_budgeted) * 100
      : 0

  return budget
}
