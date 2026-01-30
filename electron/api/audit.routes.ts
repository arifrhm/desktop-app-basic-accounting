import { Router } from 'express'
import { authMiddleware } from './auth.routes'
import * as auditService from '../services/audit.service'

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

router.get('/', async (req: any, res: any): Promise<void> => {
  try {
    const filters = {
      organization_id: req.organizationId,
      user_id: req.query.user_id ? parseInt(req.query.user_id) : undefined,
      entity_type: req.query.entity_type,
      entity_id: req.query.entity_id ? parseInt(req.query.entity_id) : undefined,
      action: req.query.action,
      start_date: req.query.start_date,
      end_date: req.query.end_date,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset) : undefined,
    }

    const result = await auditService.getAuditLogs(filters)
    res.json(result)
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_AUDIT_LOGS_FAILED' } })
  }
})

router.get('/:id', async (req: any, res: any): Promise<void> => {
  try {
    const log = await auditService.getAuditLogById(parseInt(req.params.id))
    if (!log) {
      res.status(404).json({ error: { message: 'Audit log not found', code: 'NOT_FOUND' } })
      return
    }
    res.json(log)
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_AUDIT_LOG_FAILED' } })
  }
})

export { router as auditRouter }
