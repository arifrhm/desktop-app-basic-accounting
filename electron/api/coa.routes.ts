import { Router } from 'express'
import { body, validationResult } from 'express-validator'
import { authMiddleware } from './auth.routes'
import * as coaService from '../services/coa.service'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

// Validation middleware
const validateCreateAccount = [
  body('account_number').notEmpty().withMessage('Account number is required'),
  body('account_name').notEmpty().withMessage('Account name is required'),
  body('account_type')
    .isIn(['asset', 'liability', 'equity', 'revenue', 'expense'])
    .withMessage('Valid account type required'),
]

// Require organization context
function requireOrganization(req: any, res: any, next: any): void {
  if (!req.session.organization_id) {
    res.status(400).json({
      error: {
        message: 'Organization context required',
        code: 'ORGANIZATION_REQUIRED',
      },
    })
    return
  }
  req.organizationId = req.session.organization_id
  next()
}

router.use(requireOrganization)

// Get all accounts
router.get('/', async (req: any, res: any): Promise<void> => {
  try {
    const filters = {
      organization_id: req.organizationId,
      account_type: req.query.account_type,
      is_active: req.query.is_active !== 'false',
      search: req.query.search,
      include_hierarchy: req.query.include_hierarchy === 'true',
    }

    const accounts = await coaService.getAccounts(filters)
    res.json({ accounts })
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'FETCH_ACCOUNTS_FAILED',
      },
    })
  }
})

// Get account by ID
router.get('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const account = await coaService.getAccountById(
      parseInt(req.params.id),
      req.organizationId
    )
    res.json(account)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'ACCOUNT_NOT_FOUND',
      },
    })
  }
})

// Get account balance
router.get('/:id/balance', async (req: any, res: any): Promise<void> => {
  try {
    const balance = await coaService.getAccountBalance(
      parseInt(req.params.id),
      req.organizationId,
      req.query.as_of_date
    )
    res.json(balance)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'FETCH_BALANCE_FAILED',
      },
    })
  }
})

// Create new account
router.post(
  '/',
  validateCreateAccount,
  async (req: any, res: any): Promise<void> => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      res.status(400).json({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: errors.array(),
        },
      })
      return
    }

    try {
      const account = await coaService.createAccount(
        req.organizationId,
        req.body,
        req.session.user.id
      )
      res.status(201).json(account)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'CREATE_ACCOUNT_FAILED',
        },
      })
    }
  }
)

// Update account
router.put('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const account = await coaService.updateAccount(
      parseInt(req.params.id),
      req.organizationId,
      req.body,
      req.session.user.id
    )
    res.json(account)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'UPDATE_ACCOUNT_FAILED',
      },
    })
  }
})

// Delete account
router.delete('/:id', async (req: any, res: any): Promise<void> => {
  try {
    await coaService.deleteAccount(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id
    )
    res.json({ message: 'Account deleted successfully' })
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'DELETE_ACCOUNT_FAILED',
      },
    })
  }
})

// Initialize default chart of accounts
router.post('/initialize/default', async (req: any, res: any): Promise<void> => {
  try {
    const accounts = await coaService.getDefaultChartOfAccounts(
      req.organizationId,
      req.session.user.id
    )
    res.status(201).json({
      message: 'Default chart of accounts created',
      accounts,
    })
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'INITIALIZE_COA_FAILED',
      },
    })
  }
})

export { router as coaRouter }
