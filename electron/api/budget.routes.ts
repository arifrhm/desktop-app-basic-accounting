import { Router } from 'express'
import { body, validationResult } from 'express-validator'
import { authMiddleware } from './auth.routes'
import * as budgetService from '../services/budget.service'

const router = Router()

router.use(authMiddleware)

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

const validateCreateBudget = [
  body('name').notEmpty().withMessage('Budget name is required'),
  body('fiscal_year').isInt().withMessage('Valid fiscal year required'),
  body('start_date').isISO8601().withMessage('Valid start date required'),
  body('end_date').isISO8601().withMessage('Valid end date required'),
  body('lines').isArray({ min: 1 }).withMessage('At least one line item required'),
  // Validate each budget line has valid amount
  body('lines.*.account_id').isInt({ gt: 0 }).withMessage('Valid account required for each line'),
  body('lines.*.budgeted_amount').isFloat({ gt: 0 }).withMessage('Budget amount must be greater than 0 for each line'),
]

router.get('/', async (req: any, res: any): Promise<void> => {
  try {
    const filters = {
      fiscal_year: req.query.fiscal_year ? parseInt(req.query.fiscal_year) : undefined,
      status: req.query.status,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset) : undefined,
    }

    const result = await budgetService.getBudgets(req.organizationId, filters)
    res.json(result)
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'FETCH_BUDGETS_FAILED',
      },
    })
  }
})

router.get('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const budget = await budgetService.getBudgetById(
      parseInt(req.params.id),
      req.organizationId
    )
    res.json(budget)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'BUDGET_NOT_FOUND',
      },
    })
  }
})

router.get('/:id/report', async (req: any, res: any): Promise<void> => {
  try {
    const report = await budgetService.getBudgetVsActual(
      parseInt(req.params.id),
      req.organizationId,
      req.query.as_of_date
    )
    res.json(report)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'BUDGET_REPORT_FAILED',
      },
    })
  }
})

router.post(
  '/',
  validateCreateBudget,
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
      const budget = await budgetService.createBudget(
        req.organizationId,
        req.body,
        req.session.user.id
      )
      res.status(201).json(budget)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'CREATE_BUDGET_FAILED',
        },
      })
    }
  }
)

router.put(
  '/:id',
  validateCreateBudget,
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
      const budget = await budgetService.updateBudget(
        parseInt(req.params.id),
        req.organizationId,
        req.body,
        req.session.user.id
      )
      res.json(budget)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'UPDATE_BUDGET_FAILED',
        },
      })
    }
  }
)

router.post('/:id/activate', async (req: any, res: any): Promise<void> => {
  try {
    const budget = await budgetService.activateBudget(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id
    )
    res.json(budget)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'ACTIVATE_BUDGET_FAILED',
      },
    })
  }
})

router.delete('/:id', async (req: any, res: any): Promise<void> => {
  try {
    await budgetService.deleteBudget(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id
    )
    res.json({ message: 'Budget deleted successfully' })
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'DELETE_BUDGET_FAILED',
      },
    })
  }
})

export { router as budgetRouter }
