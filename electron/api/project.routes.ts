import { Router } from 'express'
import { body, validationResult } from 'express-validator'
import { authMiddleware } from './auth.routes'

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

const validateCreateProject = [
  body('name').notEmpty().withMessage('Name is required'),
  body('code').notEmpty().withMessage('Code is required'),
]

router.get('/', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    const projects = db
      .prepare(
        `
        SELECT p.*,
               d.name as department_name,
               u.full_name as manager_name
        FROM projects p
        LEFT JOIN departments d ON d.id = p.department_id
        LEFT JOIN users u ON u.id = p.manager_id
        WHERE p.organization_id = ?
        ORDER BY p.code
      `
      )
      .all(req.organizationId)
    res.json({ projects })
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_FAILED' } })
  }
})

router.get('/:id', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    const project = db
      .prepare(
        `
        SELECT p.*,
               d.name as department_name,
               u.full_name as manager_name
        FROM projects p
        LEFT JOIN departments d ON d.id = p.department_id
        LEFT JOIN users u ON u.id = p.manager_id
        WHERE p.id = ? AND p.organization_id = ?
      `
      )
      .get(req.params.id, req.organizationId)

    if (!project) {
      res.status(404).json({ error: { message: 'Project not found', code: 'NOT_FOUND' } })
      return
    }

    res.json(project)
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_FAILED' } })
  }
})

router.post('/', validateCreateProject, async (req: any, res: any): Promise<void> => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    res.status(400).json({
      error: { message: 'Validation failed', code: 'VALIDATION_ERROR', details: errors.array() },
    })
    return
  }

  const db = req.app.get('db')
  try {
    const result = db
      .prepare(
        `
        INSERT INTO projects (organization_id, name, code, description, department_id, manager_id, status, start_date, end_date, budget_amount, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        req.organizationId,
        req.body.name,
        req.body.code,
        req.body.description || null,
        req.body.department_id || null,
        req.body.manager_id || null,
        req.body.status || 'planning',
        req.body.start_date || null,
        req.body.end_date || null,
        req.body.budget_amount || null,
        1
      )

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid)
    res.status(201).json(project)
  } catch (error: any) {
    res.status(400).json({ error: { message: error.message, code: 'CREATE_FAILED' } })
  }
})

router.put('/:id', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    const updates: string[] = []
    const values: any[] = []

    if (req.body.name !== undefined) {
      updates.push('name = ?')
      values.push(req.body.name)
    }
    if (req.body.code !== undefined) {
      updates.push('code = ?')
      values.push(req.body.code)
    }
    if (req.body.description !== undefined) {
      updates.push('description = ?')
      values.push(req.body.description)
    }
    if (req.body.department_id !== undefined) {
      updates.push('department_id = ?')
      values.push(req.body.department_id)
    }
    if (req.body.manager_id !== undefined) {
      updates.push('manager_id = ?')
      values.push(req.body.manager_id)
    }
    if (req.body.status !== undefined) {
      updates.push('status = ?')
      values.push(req.body.status)
    }
    if (req.body.start_date !== undefined) {
      updates.push('start_date = ?')
      values.push(req.body.start_date)
    }
    if (req.body.end_date !== undefined) {
      updates.push('end_date = ?')
      values.push(req.body.end_date)
    }
    if (req.body.budget_amount !== undefined) {
      updates.push('budget_amount = ?')
      values.push(req.body.budget_amount)
    }
    if (req.body.is_active !== undefined) {
      updates.push('is_active = ?')
      values.push(req.body.is_active ? 1 : 0)
    }

    updates.push('updated_at = ?')
    values.push(new Date().toISOString())
    values.push(req.params.id)

    db.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`).run(...values)
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id)
    res.json(project)
  } catch (error: any) {
    res.status(400).json({ error: { message: error.message, code: 'UPDATE_FAILED' } })
  }
})

router.delete('/:id', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id)
    res.json({ message: 'Project deleted successfully' })
  } catch (error: any) {
    res.status(400).json({ error: { message: error.message, code: 'DELETE_FAILED' } })
  }
})

export { router as projectRouter }
