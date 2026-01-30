import { Router } from 'express'
import { authMiddleware } from './auth.routes'
import { getDatabase } from '../database/connection'

const router = Router()

router.use(authMiddleware)

function requireOrganization(req: any, res: any, next: any): void {
  if (!req.session.organization_id) {
    res.status(400).json({
      error: { message: 'Organization context required', code: 'ORGANIZATION_REQUIRED' },
    })
    return
  }
  req.organizationId = req.session.organization_id
  next()
}

router.use(requireOrganization)

// Balance Sheet
router.get('/balance-sheet', async (req: any, res: any): Promise<void> => {
  const db = getDatabase()
  try {
    const asOfDate = req.query.as_of_date

    const dateFilter = asOfDate ? `AND jh.transaction_date <= '${asOfDate}'` : ''

    const accounts = db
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
          AND coa.account_type IN ('asset', 'liability', 'equity')
          AND (jh.status = 'posted' ${dateFilter} OR jl.id IS NULL)
        GROUP BY coa.id
        ORDER BY coa.account_number
      `
      )
      .all(req.organizationId)

    const balanceSheet: any = {
      assets: { current: [], non_current: [], total: 0 },
      liabilities: { current: [], non_current: [], total: 0 },
      equity: [],
      total_equity: 0,
    }

    for (const account of accounts as any[]) {
      const balance =
        account.balance_type === 'debit'
          ? account.total_debit - account.total_credit
          : account.total_credit - account.total_debit

      account.balance = balance

      if (account.account_type === 'asset') {
        // Simple logic: current assets start with 1 and are 4 digits or less
        if (account.account_number.match(/^1[0-3]\d{2}$/)) {
          balanceSheet.assets.current.push(account)
          balanceSheet.assets.total += balance
        } else {
          balanceSheet.assets.non_current.push(account)
          balanceSheet.assets.total += balance
        }
      } else if (account.account_type === 'liability') {
        if (account.account_number.match(/^2[01]\d{2}$/)) {
          balanceSheet.liabilities.current.push(account)
          balanceSheet.liabilities.total += balance
        } else {
          balanceSheet.liabilities.non_current.push(account)
          balanceSheet.liabilities.total += balance
        }
      } else {
        balanceSheet.equity.push(account)
        balanceSheet.total_equity += balance
      }
    }

    res.json(balanceSheet)
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'REPORT_FAILED' } })
  }
})

// Income Statement
router.get('/income-statement', async (req: any, res: any): Promise<void> => {
  const db = getDatabase()
  try {
    const { start_date, end_date } = req.query

    const dateFilter =
      start_date && end_date
        ? `AND jh.transaction_date >= '${start_date}' AND jh.transaction_date <= '${end_date}'`
        : ''

    const accounts = db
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
          AND coa.account_type IN ('revenue', 'expense')
          AND jh.status = 'posted'
          ${dateFilter}
        GROUP BY coa.id
        ORDER BY coa.account_number
      `
      )
      .all(req.organizationId)

    const incomeStatement: any = {
      revenue: [],
      total_revenue: 0,
      expenses: [],
      total_expenses: 0,
      net_income: 0,
    }

    for (const account of accounts as any[]) {
      const balance =
        account.balance_type === 'debit'
          ? account.total_debit - account.total_credit
          : account.total_credit - account.total_debit

      account.balance = balance

      if (account.account_type === 'revenue') {
        incomeStatement.revenue.push(account)
        incomeStatement.total_revenue += balance
      } else {
        incomeStatement.expenses.push(account)
        incomeStatement.total_expenses += balance
      }
    }

    incomeStatement.net_income =
      incomeStatement.total_revenue - incomeStatement.total_expenses

    res.json(incomeStatement)
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'REPORT_FAILED' } })
  }
})

// Cash Flow Statement (simplified - direct method)
router.get('/cash-flow', async (req: any, res: any): Promise<void> => {
  const db = getDatabase()
  try {
    const { start_date, end_date } = req.query

    const dateFilter =
      start_date && end_date
        ? `AND jh.transaction_date >= '${start_date}' AND jh.transaction_date <= '${end_date}'`
        : `AND jh.transaction_date >= date('now', 'start of month')`

    // Get cash account movements
    const cashMovements = db
      .prepare(
        `
        SELECT
          jl.debit_amount - jl.credit_amount as movement,
          coa.account_name,
          jh.transaction_date,
          jh.description
        FROM journal_lines jl
        JOIN journal_headers jh ON jh.id = jl.journal_header_id
        JOIN chart_of_accounts coa ON coa.id = jl.account_id
        WHERE jh.organization_id = ?
          AND coa.account_number LIKE '11%'
          AND jh.status = 'posted'
          ${dateFilter}
        ORDER BY jh.transaction_date
      `
      )
      .all(req.organizationId)

    const totalCashFlow = cashMovements.reduce(
      (sum: number, m: any) => sum + m.movement,
      0
    )

    res.json({
      movements: cashMovements,
      net_cash_flow: totalCashFlow,
    })
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'REPORT_FAILED' } })
  }
})

export { router as reportRouter }
