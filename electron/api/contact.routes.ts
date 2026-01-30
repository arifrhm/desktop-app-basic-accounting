import { Router } from 'express'
import { body, validationResult } from 'express-validator'
import { authMiddleware } from './auth.routes'
import * as contactService from '../services/contact.service'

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

const validateCreateContact = [
  body('contact_type')
    .isIn(['vendor', 'customer', 'both'])
    .withMessage('Valid contact type required'),
  body('name').notEmpty().withMessage('Name is required'),
  body('email').optional().isEmail().withMessage('Valid email required'),
]

router.get('/', async (req: any, res: any): Promise<void> => {
  try {
    const filters = {
      contact_type: req.query.contact_type,
      is_active: req.query.is_active !== 'false',
      search: req.query.search,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset) : undefined,
    }

    const result = await contactService.getContacts(req.organizationId, filters)
    res.json(result)
  } catch (error: any) {
    res.status(500).json({
      error: {
        message: error.message,
        code: 'FETCH_CONTACTS_FAILED',
      },
    })
  }
})

router.get('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const contact = await contactService.getContactById(
      parseInt(req.params.id),
      req.organizationId
    )
    res.json(contact)
  } catch (error: any) {
    res.status(404).json({
      error: {
        message: error.message,
        code: 'CONTACT_NOT_FOUND',
      },
    })
  }
})

router.post(
  '/',
  validateCreateContact,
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
      const contact = await contactService.createContact(
        req.organizationId,
        req.body,
        req.session.user.id
      )
      res.status(201).json(contact)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'CREATE_CONTACT_FAILED',
        },
      })
    }
  }
)

router.put('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const contact = await contactService.updateContact(
      parseInt(req.params.id),
      req.organizationId,
      req.body,
      req.session.user.id
    )
    res.json(contact)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'UPDATE_CONTACT_FAILED',
      },
    })
  }
})

router.delete('/:id', async (req: any, res: any): Promise<void> => {
  try {
    await contactService.deleteContact(
      parseInt(req.params.id),
      req.organizationId,
      req.session.user.id
    )
    res.json({ message: 'Contact deleted successfully' })
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'DELETE_CONTACT_FAILED',
      },
    })
  }
})

export { router as contactRouter }
