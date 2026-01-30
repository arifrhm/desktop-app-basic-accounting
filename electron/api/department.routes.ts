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

const validateCreateDepartment = [
  body('name').notEmpty().withMessage('Name is required'),
  body('code').notEmpty().withMessage('Code is required'),
  body('department_type')
    .isIn(['operational', 'administrative', 'sales', 'other'])
    .withMessage('Valid department type required'),
]

router.get('/', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    const departments = db
      .prepare(
        `
        SELECT d.*,
               u.full_name as manager_name,
               p.name as parent_name
        FROM departments d
        LEFT JOIN users u ON u.id = d.manager_id
        LEFT JOIN departments p ON p.id = d.parent_id
        WHERE d.organization_id = ?
        ORDER BY d.code
      `
      )
      .all(req.organizationId)
    res.json({ departments })
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_FAILED' } })
  }
})

router.get('/:id', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    const department = db
      .prepare(
        `
        SELECT d.*,
               u.full_name as manager_name,
               p.name as parent_name
        FROM departments d
        LEFT JOIN users u ON u.id = d.manager_id
        LEFT JOIN departments p ON p.id = d.parent_id
        WHERE d.id = ? AND d.organization_id = ?
      `
      )
      .get(req.params.id, req.organizationId)

    if (!department) {
      res.status(404).json({ error: { message: 'Department not found', code: 'NOT_FOUND' } })
      return
    }

    res.json(department)
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_FAILED' } })
  }
})

router.post('/', validateCreateDepartment, async (req: any, res: any): Promise<void> => {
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
        INSERT INTO departments (organization_id, name, code, department_type, parent_id, manager_id, description, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        req.organizationId,
        req.body.name,
        req.body.code,
        req.body.department_type,
        req.body.parent_id || null,
        req.body.manager_id || null,
        req.body.description || null,
        1
      )

    const department = db.prepare('SELECT * FROM departments WHERE id = ?').get(result.lastInsertRowid)
    res.status(201).json(department)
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
    if (req.body.department_type !== undefined) {
      updates.push('department_type = ?')
      values.push(req.body.department_type)
    }
    if (req.body.parent_id !== undefined) {
      updates.push('parent_id = ?')
      values.push(req.body.parent_id)
    }
    if (req.body.manager_id !== undefined) {
      updates.push('manager_id = ?')
      values.push(req.body.manager_id)
    }
    if (req.body.description !== undefined) {
      updates.push('description = ?')
      values.push(req.body.description)
    }
    if (req.body.is_active !== undefined) {
      updates.push('is_active = ?')
      values.push(req.body.is_active ? 1 : 0)
    }

    updates.push('updated_at = ?')
    values.push(new Date().toISOString())
    values.push(req.params.id)

    db.prepare(`UPDATE departments SET ${updates.join(', ')} WHERE id = ?`).run(...values)
    const department = db.prepare('SELECT * FROM departments WHERE id = ?').get(req.params.id)
    res.json(department)
  } catch (error: any) {
    res.status(400).json({ error: { message: error.message, code: 'UPDATE_FAILED' } })
  }
})

router.delete('/:id', async (req: any, res: any): Promise<void> => {
  const db = req.app.get('db')
  try {
    db.prepare('DELETE FROM departments WHERE id = ?').run(req.params.id)
    res.json({ message: 'Department deleted successfully' })
  } catch (error: any) {
    res.status(400).json({ error: { message: error.message, code: 'DELETE_FAILED' } })
  }
})

export { router as departmentRouter }
