import { getDatabase } from '../database/connection'
import { createAuditLog } from './audit.service'

export interface CreateAccountInput {
  account_number: string
  account_name: string
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
  parent_id?: number
  description?: string
  balance_type?: 'debit' | 'credit'
  allow_manual_entries?: boolean
}

export interface UpdateAccountInput {
  account_name?: string
  description?: string
  is_active?: boolean
  balance_type?: 'debit' | 'credit'
  allow_manual_entries?: boolean
}

export interface GetAccountsFilters {
  organization_id: number
  account_type?: string
  is_active?: boolean
  search?: string
  include_hierarchy?: boolean
}

export async function createAccount(
  organizationId: number,
  input: CreateAccountInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Check if account number already exists for this organization
  const existing = db
    .prepare(
      'SELECT id FROM chart_of_accounts WHERE organization_id = ? AND account_number = ?'
    )
    .get(organizationId, input.account_number)

  if (existing) {
    throw new Error('Account number already exists in this organization')
  }

  // Determine balance type based on account type if not provided
  let balanceType = input.balance_type
  if (!balanceType) {
    balanceType = ['asset', 'expense'].includes(input.account_type)
      ? 'debit'
      : 'credit'
  }

  const result = db
    .prepare(
      `
      INSERT INTO chart_of_accounts (
        organization_id, account_number, account_name, account_type,
        parent_id, description, is_active, balance_type, allow_manual_entries
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      organizationId,
      input.account_number,
      input.account_name,
      input.account_type,
      input.parent_id || null,
      input.description || null,
      1,
      balanceType,
      input.allow_manual_entries !== undefined ? input.allow_manual_entries : 1
    )

  const accountId = result.lastInsertRowid as number

  const account = db
    .prepare('SELECT * FROM chart_of_accounts WHERE id = ?')
    .get(accountId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'chart_of_accounts',
    entity_id: accountId,
    action: 'create',
    new_value: JSON.stringify(account),
  })

  return account
}

export async function getAccounts(
  filters: GetAccountsFilters
): Promise<any[]> {
  const db = getDatabase()

  const conditions: string[] = ['coa.organization_id = ?']
  const values: any[] = [filters.organization_id]

  if (filters.account_type) {
    conditions.push('coa.account_type = ?')
    values.push(filters.account_type)
  }

  if (filters.is_active !== undefined) {
    conditions.push('coa.is_active = ?')
    values.push(filters.is_active ? 1 : 0)
  }

  if (filters.search) {
    conditions.push(
      '(coa.account_number LIKE ? OR coa.account_name LIKE ?)'
    )
    const searchPattern = `%${filters.search}%`
    values.push(searchPattern, searchPattern)
  }

  const whereClause = conditions.join(' AND ')

  const accounts = db
    .prepare(
      `
      SELECT coa.*,
             p.account_number as parent_account_number,
             p.account_name as parent_account_name
      FROM chart_of_accounts coa
      LEFT JOIN chart_of_accounts p ON p.id = coa.parent_id
      WHERE ${whereClause}
      ORDER BY coa.account_number
    `
    )
    .all(...values)

  // Build hierarchy if requested
  if (filters.include_hierarchy) {
    return buildAccountHierarchy(accounts)
  }

  return accounts
}

export async function getAccountById(
  accountId: number,
  organizationId: number
): Promise<any> {
  const db = getDatabase()

  const account = db
    .prepare(
      `
      SELECT coa.*,
             p.account_number as parent_account_number,
             p.account_name as parent_account_name
      FROM chart_of_accounts coa
      LEFT JOIN chart_of_accounts p ON p.id = coa.parent_id
      WHERE coa.id = ? AND coa.organization_id = ?
    `
    )
    .get(accountId, organizationId)

  if (!account) {
    throw new Error('Account not found')
  }

  // Get children
  const children = db
    .prepare(
      'SELECT * FROM chart_of_accounts WHERE parent_id = ? ORDER BY account_number'
    )
    .all(accountId)

  return { ...(account as any), children }
}

export async function updateAccount(
  accountId: number,
  organizationId: number,
  input: UpdateAccountInput,
  userId: number
): Promise<any> {
  const db = getDatabase()

  // Get existing account
  const existing = await getAccountById(accountId, organizationId)

  // Build update query
  const updates: string[] = []
  const values: any[] = []

  if (input.account_name !== undefined) {
    updates.push('account_name = ?')
    values.push(input.account_name)
  }
  if (input.description !== undefined) {
    updates.push('description = ?')
    values.push(input.description)
  }
  if (input.is_active !== undefined) {
    // Check if account is used in transactions before deactivating
    if (input.is_active === false && existing.is_active) {
      const usedInTransactions = db
        .prepare(
          'SELECT COUNT(*) as count FROM journal_lines WHERE account_id = ?'
        )
        .get(accountId) as { count: number }

      if (usedInTransactions.count > 0) {
        throw new Error(
          'Cannot deactivate account that is used in transactions'
        )
      }
    }
    updates.push('is_active = ?')
    values.push(input.is_active ? 1 : 0)
  }
  if (input.balance_type !== undefined) {
    updates.push('balance_type = ?')
    values.push(input.balance_type)
  }
  if (input.allow_manual_entries !== undefined) {
    updates.push('allow_manual_entries = ?')
    values.push(input.allow_manual_entries ? 1 : 0)
  }

  if (updates.length === 0) {
    return existing
  }

  updates.push('updated_at = ?')
  values.push(new Date().toISOString())
  values.push(accountId)

  db.prepare(
    `UPDATE chart_of_accounts SET ${updates.join(', ')} WHERE id = ?`
  ).run(...values)

  const updated = await getAccountById(accountId, organizationId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'chart_of_accounts',
    entity_id: accountId,
    action: 'update',
    old_value: JSON.stringify(existing),
    new_value: JSON.stringify(updated),
  })

  return updated
}

export async function deleteAccount(
  accountId: number,
  organizationId: number,
  userId: number
): Promise<void> {
  const db = getDatabase()

  // Check if account exists
  const account = await getAccountById(accountId, organizationId)

  // Check if account has children
  const hasChildren = db
    .prepare('SELECT COUNT(*) as count FROM chart_of_accounts WHERE parent_id = ?')
    .get(accountId) as { count: number }

  if (hasChildren.count > 0) {
    throw new Error('Cannot delete account with child accounts')
  }

  // Check if account is used in transactions
  const usedInTransactions = db
    .prepare('SELECT COUNT(*) as count FROM journal_lines WHERE account_id = ?')
    .get(accountId) as { count: number }

  if (usedInTransactions.count > 0) {
    throw new Error('Cannot delete account that is used in transactions')
  }

  // Delete account
  db.prepare('DELETE FROM chart_of_accounts WHERE id = ?').run(accountId)

  // Create audit log
  await createAuditLog({
    organization_id: organizationId,
    user_id: userId,
    entity_type: 'chart_of_accounts',
    entity_id: accountId,
    action: 'delete',
    old_value: JSON.stringify(account),
  })
}

export async function getAccountBalance(
  accountId: number,
  organizationId: number,
  asOfDate?: string
): Promise<any> {
  const db = getDatabase()

  const account = await getAccountById(accountId, organizationId)

  let dateFilter = ''
  const params: any[] = [accountId]

  if (asOfDate) {
    dateFilter = 'AND j.transaction_date <= ?'
    params.push(asOfDate)
  }

  const balance = db
    .prepare(
      `
      SELECT
        COALESCE(SUM(jl.debit_amount), 0) as total_debit,
        COALESCE(SUM(jl.credit_amount), 0) as total_credit
      FROM journal_lines jl
      JOIN journal_headers j ON j.id = jl.journal_header_id
      WHERE jl.account_id = ? AND j.status = 'posted' ${dateFilter}
    `
    )
    .get(...params) as { total_debit: number; total_credit: number }

  // Calculate net balance based on balance type
  let netBalance = 0
  if (account.balance_type === 'debit') {
    netBalance = balance.total_debit - balance.total_credit
  } else {
    netBalance = balance.total_credit - balance.total_debit
  }

  return {
    account_id: accountId,
    account_number: account.account_number,
    account_name: account.account_name,
    account_type: account.account_type,
    balance_type: account.balance_type,
    total_debit: balance.total_debit,
    total_credit: balance.total_credit,
    net_balance: netBalance,
    as_of_date: asOfDate || new Date().toISOString(),
  }
}

function buildAccountHierarchy(accounts: any[]): any[] {
  const accountMap = new Map()
  const rootAccounts: any[] = []

  // Create a map for quick lookup
  accounts.forEach((account) => {
    accountMap.set(account.id, { ...account, children: [] })
  })

  // Build the hierarchy
  accountMap.forEach((account) => {
    if (account.parent_id) {
      const parent = accountMap.get(account.parent_id)
      if (parent) {
        parent.children.push(account)
      }
    } else {
      rootAccounts.push(account)
    }
  })

  return rootAccounts
}

export async function getDefaultChartOfAccounts(
  organizationId: number,
  userId: number
): Promise<any[]> {
  const defaultAccounts: Omit<CreateAccountInput, 'organization_id'>[] = [
    // Assets
    { account_number: '1000', account_name: 'Assets', account_type: 'asset' },
    { account_number: '1100', account_name: 'Current Assets', account_type: 'asset', parent_id: 0 },
    { account_number: '1110', account_name: 'Cash', account_type: 'asset', parent_id: 0 },
    { account_number: '1120', account_name: 'Bank', account_type: 'asset', parent_id: 0 },
    { account_number: '1130', account_name: 'Accounts Receivable', account_type: 'asset', parent_id: 0 },
    { account_number: '1140', account_name: 'Inventory', account_type: 'asset', parent_id: 0 },
    { account_number: '1200', account_name: 'Fixed Assets', account_type: 'asset', parent_id: 0 },
    { account_number: '1210', account_name: 'Equipment', account_type: 'asset', parent_id: 0 },
    { account_number: '1220', account_name: 'Accumulated Depreciation', account_type: 'asset', parent_id: 0 },

    // Liabilities
    { account_number: '2000', account_name: 'Liabilities', account_type: 'liability' },
    { account_number: '2100', account_name: 'Current Liabilities', account_type: 'liability', parent_id: 0 },
    { account_number: '2110', account_name: 'Accounts Payable', account_type: 'liability', parent_id: 0 },
    { account_number: '2120', account_name: 'Accrued Expenses', account_type: 'liability', parent_id: 0 },
    { account_number: '2200', account_name: 'Long-term Liabilities', account_type: 'liability', parent_id: 0 },
    { account_number: '2210', account_name: 'Loans Payable', account_type: 'liability', parent_id: 0 },

    // Equity
    { account_number: '3000', account_name: 'Equity', account_type: 'equity' },
    { account_number: '3100', account_name: 'Owner\'s Capital', account_type: 'equity', parent_id: 0 },
    { account_number: '3200', account_name: 'Retained Earnings', account_type: 'equity', parent_id: 0 },
    { account_number: '3300', account_name: 'Drawings', account_type: 'equity', parent_id: 0 },

    // Revenue
    { account_number: '4000', account_name: 'Revenue', account_type: 'revenue' },
    { account_number: '4100', account_name: 'Sales Revenue', account_type: 'revenue', parent_id: 0 },
    { account_number: '4200', account_name: 'Service Revenue', account_type: 'revenue', parent_id: 0 },
    { account_number: '4300', account_name: 'Other Income', account_type: 'revenue', parent_id: 0 },

    // Expenses
    { account_number: '5000', account_name: 'Expenses', account_type: 'expense' },
    { account_number: '5100', account_name: 'Cost of Goods Sold', account_type: 'expense', parent_id: 0 },
    { account_number: '5200', account_name: 'Operating Expenses', account_type: 'expense', parent_id: 0 },
    { account_number: '5210', account_name: 'Salaries and Wages', account_type: 'expense', parent_id: 0 },
    { account_number: '5220', account_name: 'Rent Expense', account_type: 'expense', parent_id: 0 },
    { account_number: '5230', account_name: 'Utilities Expense', account_type: 'expense', parent_id: 0 },
    { account_number: '5240', account_name: 'Office Supplies', account_type: 'expense', parent_id: 0 },
  ]

  const createdAccounts: any[] = []
  const parentIdMap = new Map<string, number>()

  for (const accountData of defaultAccounts) {
    const input = { ...accountData }

    // Handle parent_id mapping
    if (input.parent_id === 0) {
      // Find the parent by account number to get its ID
      const parentNumber = input.account_number.slice(0, -1) + '0'
      if (parentIdMap.has(parentNumber)) {
        input.parent_id = parentIdMap.get(parentNumber)
      } else {
        delete input.parent_id
      }
    }

    delete (input as any).parent_id

    const created = await createAccount(organizationId, input as CreateAccountInput, userId)
    createdAccounts.push(created)

    // Store mapping for child accounts
    parentIdMap.set(input.account_number, created.id)
  }

  return createdAccounts
}
