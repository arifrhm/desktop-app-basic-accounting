'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { budgetsApi, coaApi } from '@/lib/api'
import { Plus, Loader2, Wallet, Check } from 'lucide-react'
import Link from 'next/link'
import { clsx } from 'clsx'

export default function BudgetsPage() {
  const queryClient = useQueryClient()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [formError, setFormError] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    fiscal_year: new Date().getFullYear(),
    start_date: '',
    end_date: '',
    lines: [] as any[],
  })

  const { data: budgetsData, isLoading, error } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => budgetsApi.getAll(),
  })

  const { data: accountsData } = useQuery({
    queryKey: ['coa'],
    queryFn: () => coaApi.getAll({ is_active: true }),
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => budgetsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      setShowCreateModal(false)
      resetForm()
    },
  })

  const activateMutation = useMutation({
    mutationFn: (id: number) => budgetsApi.activate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
    },
  })

  const budgets = (budgetsData as any)?.budgets || []
  const accounts = (accountsData as any)?.accounts || []

  function resetForm() {
    setFormError('')
    setFormData({
      name: '',
      fiscal_year: new Date().getFullYear(),
      start_date: '',
      end_date: '',
      lines: [],
    })
  }

  function addLine() {
    setFormData({
      ...formData,
      lines: [...formData.lines, { account_id: 0, budgeted_amount: 0 }],
    })
  }

  function updateLine(index: number, field: string, value: any) {
    const newLines = [...formData.lines]
    newLines[index] = { ...newLines[index], [field]: value }
    setFormData({ ...formData, lines: newLines })
    setFormError('') // Clear error when user updates a line
  }

  function removeLine(index: number) {
    setFormData({
      ...formData,
      lines: formData.lines.filter((_, i) => i !== index),
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')

    // Validate budget lines - amount must be greater than 0
    const invalidLines = formData.lines.filter((line: any) => {
      const amount = parseFloat(line.budgeted_amount)
      // Check for NaN, undefined, null, or values <= 0
      return isNaN(amount) || amount === null || amount === undefined || amount <= 0
    })

    if (invalidLines.length > 0) {
      setFormError('Budget amount must be greater than 0 for all lines')
      return
    }

    createMutation.mutate(formData)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Budgets</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
          data-testid="new-budget-button"
        >
          <Plus className="h-4 w-4" />
          New Budget
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
          <p className="font-medium">Error loading budgets</p>
          <p className="text-sm">{error?.message || 'Unknown error'}</p>
        </div>
      ) : budgets.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <Wallet className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No budgets yet</h3>
          <p className="text-gray-500 mb-4">Create your first budget</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
          >
            Create Budget
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgets.map((budget: any) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              onActivate={() => activateMutation.mutate(budget.id)}
            />
          ))}
        </div>
      )}

      {showCreateModal && (
        <CreateModal
          formData={formData}
          onChange={setFormData}
          accounts={accounts}
          onSubmit={handleSubmit}
          onCancel={() => {
            setShowCreateModal(false)
            resetForm()
            setFormError('')
          }}
          onAddLine={addLine}
          onUpdateLine={updateLine}
          onRemoveLine={removeLine}
          loading={createMutation.isPending}
          error={createMutation.error?.message || formError}
        />
      )}
    </div>
  )
}

function BudgetCard({ budget, onActivate }: { budget: any; onActivate: () => void }) {
  const progress = budget.total_budgeted > 0
    ? (budget.total_actual / budget.total_budgeted) * 100
    : 0

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="p-2 bg-green-50 rounded-lg">
          <Wallet className="h-5 w-5 text-green-600" />
        </div>
        <span
          className={clsx(
            'text-xs px-2 py-1 rounded-full',
            budget.status === 'active'
              ? 'bg-green-100 text-green-700'
              : 'bg-gray-100 text-gray-700'
          )}
        >
          {budget.status}
        </span>
      </div>

      <h3 className="font-semibold text-gray-900 mb-1">{budget.name}</h3>
      <p className="text-sm text-gray-500 mb-4">Fiscal Year {budget.fiscal_year}</p>

      <div className="space-y-2 text-sm mb-4">
        <div className="flex justify-between">
          <span className="text-gray-600">Budgeted:</span>
          <span className="font-medium">${budget.total_budgeted?.toFixed(2) || '0.00'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Actual:</span>
          <span className="font-medium">${budget.total_actual?.toFixed(2) || '0.00'}</span>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-gray-600">Progress</span>
          <span className="font-medium">{progress.toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full"
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <Link
          href={`/budgets/${budget.id}`}
          className="text-sm text-primary hover:underline"
        >
          View Details
        </Link>
        {budget.status === 'draft' && (
          <button
            onClick={onActivate}
            className="flex items-center gap-1 text-sm text-green-600 hover:text-green-700"
          >
            <Check className="h-4 w-4" />
            Activate
          </button>
        )}
      </div>
    </div>
  )
}

function CreateModal({
  formData,
  onChange,
  accounts,
  onSubmit,
  onCancel,
  onAddLine,
  onUpdateLine,
  onRemoveLine,
  loading,
  error,
}: any) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl my-8">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Create Budget</h2>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 space-y-4 max-h-[70vh] overflow-y-auto" data-testid="budget-form">
          {error && (
            <div className="p-3 bg-red-50 text-red-800 text-sm rounded-md">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Budget Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => onChange({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
              data-testid="budget-name-input"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fiscal Year *
              </label>
              <input
                type="number"
                step="1"
                min="2000"
                max="2100"
                value={formData.fiscal_year}
                onChange={(e) => onChange({ ...formData, fiscal_year: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                required
                data-testid="budget-fiscal-year-input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => onChange({ ...formData, start_date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                required
                data-testid="budget-start-date-input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date *
              </label>
              <input
                type="date"
                value={formData.end_date}
                onChange={(e) => onChange({ ...formData, end_date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                required
                data-testid="budget-end-date-input"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Budget Lines *
              </label>
              <button
                type="button"
                onClick={onAddLine}
                className="text-sm text-primary hover:underline"
                data-testid="budget-add-line-button"
              >
                + Add Line
              </button>
            </div>

            {formData.lines.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center border border-dashed border-gray-300 rounded-md">
                No budget lines. Add at least one line.
              </p>
            ) : (
              <div className="space-y-2">
                {formData.lines.map((line: any, index: number) => (
                  <div key={index} className="flex items-center gap-2">
                    <select
                      value={line.account_id}
                      onChange={(e) => onUpdateLine(index, 'account_id', parseInt(e.target.value))}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                      required
                    >
                      <option value="">Select Account</option>
                      {accounts.map((acc: any) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.account_number} - {acc.account_name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount"
                      value={line.budgeted_amount}
                      onChange={(e) => onUpdateLine(index, 'budgeted_amount', parseFloat(e.target.value))}
                      className="w-32 px-3 py-2 border border-gray-300 rounded-md text-sm"
                      required
                      data-testid={`budget-amount-input-${index}`}
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveLine(index)}
                      className="text-red-600 hover:text-red-700"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
              disabled={loading}
              data-testid="budget-cancel-button"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || formData.lines.length === 0}
              className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50"
              data-testid="budget-submit-button"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
