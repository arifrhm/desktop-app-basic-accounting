import { Router } from 'express'
import { body, validationResult } from 'express-validator'
import { authMiddleware } from './auth.routes'
import * as journalService from '../services/journal.service'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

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

// Validation middleware
const validateCreateJournal = [
  body('transaction_date').notEmpty().withMessage('Transaction date is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('lines').isArray({ min: 2 }).withMessage('At least 2 line items required'),
  body('lines.*.account_id').isInt().withMessage('Valid account_id required'),
  body('lines.*.debit_amount').isFloat({ min: 0 }).withMessage('Debit must be non-negative'),
  body('lines.*.credit_amount').isFloat({ min: 0 }).withMessage('Credit must be non-negative'),
]

// Get all journals
router.get('/', async (req: any, res: any): Promise<void> => {
  try {
    const filters = {
      organization_id: req.organizationId,
      status: req.query.status,
      journal_type: req.query.journal_type,
      start_date: req.query.start_date,
      end_date: req.query.end_date,
      account_id: req.query.account_id ? parseInt(req.query.account_id) : undefined,
      department_id: req.query.department_id ? parseInt(req.query.department_id) : undefined,
      project_id: req.query.project_id ? parseInt(req.query.project_id) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset) : undefined,
    }

    const result = await journalService.getJournals(filters)
    res.json(result)
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'FETCH_JOURNALS_FAILED',
      },
    })
  }
})

// Get journal by ID
router.get('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const journal = await journalService.getJournalById(
      parseInt(req.params.id),
      req.organizationId
    )
    res.json(journal)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'JOURNAL_NOT_FOUND',
      },
    })
  }
})

// Create new journal
router.post(
  '/',
  validateCreateJournal,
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
      const journal = await journalService.createJournal(
        req.organizationId,
        req.body,
        req.session.user.id
      )
      res.status(201).json(journal)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'CREATE_JOURNAL_FAILED',
        },
      })
    }
  }
)

// Update journal
router.put('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const journal = await journalService.updateJournal(
      parseInt(req.params.id),
      req.organizationId,
      req.body,
      req.session.user.id
    )
    res.json(journal)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'UPDATE_JOURNAL_FAILED',
      },
    })
  }
})

// Post journal
router.post('/:id/post', async (req: any, res: any): Promise<void> => {
  try {
    const journal = await journalService.postJournal(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id
    )
    res.json(journal)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'POST_JOURNAL_FAILED',
      },
    })
  }
})

// Reverse journal
router.post('/:id/reverse', async (req: any, res: any): Promise<void> => {
  try {
    const { reason } = req.body
    const journal = await journalService.reverseJournal(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id,
      reason
    )
    res.status(201).json(journal)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'REVERSE_JOURNAL_FAILED',
      },
    })
  }
})

// Delete journal
router.delete('/:id', async (req: any, res: any): Promise<void> => {
  try {
    await journalService.deleteJournal(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id
    )
    res.json({ message: 'Journal deleted successfully' })
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'DELETE_JOURNAL_FAILED',
      },
    })
  }
})

// Get trial balance
router.get('/reports/trial-balance', async (req: any, res: any): Promise<void> => {
  try {
    const filters = {
      as_of_date: req.query.as_of_date,
      department_id: req.query.department_id ? parseInt(req.query.department_id) : undefined,
      project_id: req.query.project_id ? parseInt(req.query.project_id) : undefined,
    }

    const result = await journalService.getTrialBalance(req.organizationId, filters)
    res.json(result)
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'TRIAL_BALANCE_FAILED',
      },
    })
  }
})

export { router as journalRouter }
