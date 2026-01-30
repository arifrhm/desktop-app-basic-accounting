import { Router } from 'express'
import { body, validationResult } from 'express-validator'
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

// Simple keyword-based COA suggestion
router.post(
  '/suggest-journal',
  [body('description').notEmpty().withMessage('Description required')],
  async (req: any, res: any): Promise<void> => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      res.status(400).json({
        error: { message: 'Validation failed', code: 'VALIDATION_ERROR', details: errors.array() },
      })
      return
    }

    const db = getDatabase()
    try {
      const { description, amount } = req.body

      // Get all active accounts
      const accounts = db
        .prepare(
          `
          SELECT id, account_number, account_name, account_type
          FROM chart_of_accounts
          WHERE organization_id = ? AND is_active = 1
          ORDER BY account_number
        `
        )
        .all(req.organizationId)

      // Simple keyword matching
      const keywords = description.toLowerCase().split(/\s+/)
      const suggestions: any[] = []

      // Keyword to account type mapping
      const typeKeywords: Record<string, string[]> = {
        asset: ['cash', 'bank', 'receivable', 'inventory', 'prepaid', 'asset'],
        liability: ['payable', 'accrued', 'loan', 'debt', 'liability'],
        expense: ['expense', 'cost', 'salary', 'rent', 'utility', 'supply'],
        revenue: ['sales', 'revenue', 'income', 'fee', 'service'],
      }

      for (const account of accounts as any[]) {
        let score = 0
        const accountLower = account.account_name.toLowerCase()

        // Check if keywords match account name
        for (const keyword of keywords) {
          if (accountLower.includes(keyword)) {
            score += 10
          }
        }

        // Check type matches keywords
        for (const [type, typeWords] of Object.entries(typeKeywords)) {
          if (account.account_type === type) {
            for (const word of typeWords) {
              if (keywords.some((k: string) => k.includes(word))) {
                score += 5
              }
            }
          }
        }

        if (score > 0) {
          suggestions.push({ ...account, score })
        }
      }

      // Sort by score
      suggestions.sort((a, b) => b.score - a.score)

      // Return top suggestions
      const topSuggestions = suggestions.slice(0, 5)

      // Store suggestion in database
      const suggestionId = db
        .prepare(
          `
          INSERT INTO ai_suggestions (organization_id, user_id, suggestion_type, input_data, suggested_data, confidence_score, status)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          req.organizationId,
          req.session.user.id,
          'coa_suggestion',
          JSON.stringify({ description, amount }),
          JSON.stringify(topSuggestions),
          topSuggestions.length > 0 ? topSuggestions[0].score / 100 : 0,
          'pending'
        ).lastInsertRowid

      res.json({
        suggestion_id: suggestionId,
        suggestions: topSuggestions,
      })
    } catch (error: any) {
      res.status(500).json({ error: { message: error.message, code: 'AI_SUGGESTION_FAILED' } })
    }
  }
)

// Detect potential duplicates
router.post('/detect-duplicates', async (req: any, res: any): Promise<void> => {
  const db = getDatabase()
  try {
    const { entity_type, data } = req.body

    if (entity_type === 'contact') {
      const duplicates = db
        .prepare(
          `
          SELECT * FROM contacts
          WHERE organization_id = ?
            AND (email = ? OR name LIKE ? OR tax_id = ?)
            AND is_active = 1
        `
        )
        .all(
          req.organizationId,
          data.email || '',
          `%${data.name || ''}%`,
          data.tax_id || ''
        )

      res.json({ duplicates, count: duplicates.length })
    } else if (entity_type === 'journal') {
      const { amount, account_id, transaction_date } = data

      const duplicates = db
        .prepare(
          `
          SELECT jh.*, jl.*
          FROM journal_headers jh
          JOIN journal_lines jl ON jl.journal_header_id = jh.id
          WHERE jh.organization_id = ?
            AND jl.account_id = ?
            AND jl.debit_amount = ?
            AND jh.transaction_date = ?
            AND jh.status = 'posted'
        `
        )
        .all(req.organizationId, account_id, amount, transaction_date)

      res.json({ duplicates, count: duplicates.length })
    } else {
      res.json({ duplicates: [], count: 0 })
    }
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'DUPLICATE_CHECK_FAILED' } })
  }
})

// Accept or reject suggestion
router.post('/suggestions/:id/respond', async (req: any, res: any): Promise<void> => {
  const db = getDatabase()
  try {
    const { action, feedback } = req.body

    if (!['accept', 'reject', 'dismiss'].includes(action)) {
      res.status(400).json({
        error: { message: 'Action must be accept, reject, or dismiss', code: 'INVALID_ACTION' },
      })
      return
    }

    db.prepare(
      `
      UPDATE ai_suggestions
      SET status = ?, feedback = ?, responded_at = ?
      WHERE id = ?
    `
    ).run(action, feedback || null, new Date().toISOString(), req.params.id)

    res.json({ message: `Suggestion ${action}ed successfully` })
  } catch (error: any) {
    res.status(400).json({ error: { message: error.message, code: 'RESPOND_FAILED' } })
  }
})

// Get suggestion history
router.get('/suggestions/history', async (req: any, res: any): Promise<void> => {
  const db = getDatabase()
  try {
    const limit = req.query.limit ? parseInt(req.query.limit) : 50
    const offset = req.query.offset ? parseInt(req.query.offset) : 0

    const suggestions = db
      .prepare(
        `
        SELECT * FROM ai_suggestions
        WHERE organization_id = ? AND user_id = ?
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `
      )
      .all(req.organizationId, req.session.user.id, limit, offset)

    res.json({ suggestions })
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message, code: 'FETCH_HISTORY_FAILED' } })
  }
})

export { router as aiRouter }
