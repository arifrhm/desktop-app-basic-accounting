import { Router, Request, Response, NextFunction } from 'express'
import { body, validationResult } from 'express-validator'
import {
  login,
  register,
  logout,
  getSession,
  switchOrganization,
} from '../services/auth.service'

const router = Router()

// Session interface
interface SessionRequest extends Request {
  session?: any
  sessionId?: string
  organizationId?: number
}

// Middleware to extract session from header
async function authMiddleware(
  req: SessionRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const sessionId = req.headers['x-session-id'] as string

  if (!sessionId) {
    res.status(401).json({
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      },
    })
    return
  }

  try {
    const session = await getSession(sessionId)

    if (!session) {
      res.status(401).json({
        error: {
          message: 'Invalid or expired session',
          code: 'INVALID_SESSION',
        },
      })
      return
    }

    // If X-Organization-Id header is present, override the session's organization_id
    // This allows the frontend to dynamically switch organizations
    const headerOrgId = req.headers['x-organization-id'] as string
    if (headerOrgId) {
      session.organization_id = parseInt(headerOrgId)
    }

    req.session = session
    req.sessionId = sessionId
    next()
  } catch (error: any) {
    res.status(401).json({
      error: {
        message: error.message || 'Authentication failed',
        code: 'AUTH_FAILED',
      },
    })
  }
}

// Validation middleware
const validateLogin = [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
]

const validateRegister = [
  body('email').isEmail().withMessage('Valid email required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('full_name').notEmpty().withMessage('Full name required'),
]

// Register new user
router.post('/register', validateRegister, async (req: any, res: any): Promise<void> => {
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
    const result = await register(req.body)
    res.status(201).json(result)
  } catch (error: any) {
    res.status(400).json({
      error: {
        message: error.message,
        code: 'REGISTRATION_FAILED',
      },
    })
  }
})

// Login
router.post('/login', validateLogin, async (req: any, res: any): Promise<void> => {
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
    const result = await login(req.body)
    res.json(result)
  } catch (error: any) {
    res.status(401).json({
      error: {
        message: error.message || 'Login failed',
        code: 'LOGIN_FAILED',
      },
    })
  }
})

// Logout
router.post('/logout', async (req: any, res: any): Promise<void> => {
  const sessionId = req.headers['x-session-id'] as string

  if (sessionId) {
    await logout(sessionId)
  }

  res.json({ message: 'Logged out successfully' })
})

// Get current session
router.get('/me', authMiddleware, async (req: any, res: any): Promise<void> => {
  res.json(req.session)
})

// Switch organization
router.post(
  '/switch-organization',
  authMiddleware,
  async (req: any, res: any): Promise<void> => {
    try {
      const { organization_id } = req.body

      if (!organization_id) {
        res.status(400).json({
          error: {
            message: 'organization_id is required',
            code: 'VALIDATION_ERROR',
          },
        })
        return
      }

      const result = await switchOrganization(req.sessionId, organization_id)
      res.json(result)
    } catch (error: any) {
      res.status(400).json({
        error: {
          message: error.message,
          code: 'SWITCH_ORG_FAILED',
        },
      })
    }
  }
)

export { router as authRouter }
export { authMiddleware, type SessionRequest }
