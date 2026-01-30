import { Router } from 'express'
import { body, validationResult } from 'express-validator'
import { authMiddleware } from './auth.routes'
import * as organizationService from '../services/organization.service'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

// Validation middleware
const validateCreateOrganization = [
  body('name').notEmpty().withMessage('Name is required'),
  body('legal_name').notEmpty().withMessage('Legal name is required'),
  body('city').notEmpty().withMessage('City is required'),
  body('country').notEmpty().withMessage('Country is required'),
  body('currency')
    .isLength({ min: 3, max: 3 })
    .withMessage('Currency must be 3 characters (ISO 4217)'),
  body('fiscal_year_start_month')
    .isInt({ min: 1, max: 12 })
    .withMessage('Fiscal year start month must be between 1 and 12'),
]

// Get all organizations for current user
router.get('/', async (req: any, res: any): Promise<void> => {
  try {
    const organizations = await organizationService.getOrganizations(
      req.session.user.id
    )
    res.json({ organizations })
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'FETCH_ORGANIZATIONS_FAILED',
      },
    })
  }
})

// Get single organization
router.get('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const organization = await organizationService.getOrganizationById(
      parseInt(req.params.id),
      req.session.user.id
    )
    res.json(organization)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'ORGANIZATION_NOT_FOUND',
      },
    })
  }
})

// Create new organization
router.post(
  '/',
  validateCreateOrganization,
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
      const organization = await organizationService.createOrganization(
        req.body,
        req.session.user.id
      )
      res.status(201).json(organization)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'CREATE_ORGANIZATION_FAILED',
        },
      })
    }
  }
)

// Update organization
router.put('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const organization = await organizationService.updateOrganization(
      parseInt(req.params.id),
      req.body,
      req.session.user.id
    )
    res.json(organization)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'UPDATE_ORGANIZATION_FAILED',
      },
    })
  }
})

// Get organization users
router.get('/:id/users', async (req: any, res: any): Promise<void> => {
  try {
    const includePending = req.query.include_pending === 'true'
    const users = await organizationService.getOrganizationUsers(
      parseInt(req.params.id),
      includePending
    )
    res.json({ users })
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'FETCH_USERS_FAILED',
      },
    })
  }
})

// Request to join organization
router.post(
  '/:id/join-request',
  async (req: any, res: any): Promise<void> => {
    try {
      const result = await organizationService.requestJoinOrganization(
        parseInt(req.params.id),
        req.session.user.id
      )
      res.status(201).json(result)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'JOIN_REQUEST_FAILED',
        },
      })
    }
  }
)

// Respond to join request (approve/reject)
router.post(
  '/:id/join-request/:userId/respond',
  async (req: any, res: any): Promise<void> => {
    try {
      const { action, role } = req.body

      if (!action || !['approve', 'reject'].includes(action)) {
        res.status(400).json({
          error: {
            message: 'Action must be either "approve" or "reject"',
            code: 'VALIDATION_ERROR',
          },
        })
        return
      }

      const result = await organizationService.respondToJoinRequest(
        parseInt(req.params.id),
        parseInt(req.params.userId),
        action,
        req.session.user.id,
        role
      )
      res.json(result)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'RESPOND_REQUEST_FAILED',
        },
      })
    }
  }
)

// Add user to organization
router.post('/:id/users', async (req: any, res: any): Promise<void> => {
  try {
    const { user_id, role } = req.body

    if (!user_id || !role) {
      res.status(400).json({
        error: {
          message: 'user_id and role are required',
          code: 'VALIDATION_ERROR',
        },
      })
      return
    }

    const result = await organizationService.addUserToOrganization(
      parseInt(req.params.id),
      user_id,
      role,
      req.session.user.id
    )
    res.status(201).json(result)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'ADD_USER_FAILED',
      },
    })
  }
})

// Remove user from organization
router.delete(
  '/:id/users/:userId',
  async (req: any, res: any): Promise<void> => {
    try {
      await organizationService.removeUserFromOrganization(
        parseInt(req.params.id),
        parseInt(req.params.userId),
        req.session.user.id
      )
      res.json({ message: 'User removed from organization' })
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'REMOVE_USER_FAILED',
        },
      })
    }
  }
)

export { router as organizationRouter }
