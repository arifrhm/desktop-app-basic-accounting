'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { journalsApi, coaApi } from '@/lib/api'
import { Plus, Loader2, FileText, Check, X } from 'lucide-react'
import Link from 'next/link'
import { clsx } from 'clsx'
import { useJournalFormStore } from '@/lib/store'

export default function JournalsPage() {
  const queryClient = useQueryClient()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [filterStatus, setFilterStatus] = useState<string>('')
  const { lines, resetForm, ...formStore } = useJournalFormStore()

  const { data: journalsData, isLoading } = useQuery({
    queryKey: ['journals', { status: filterStatus }],
    queryFn: () => journalsApi.getAll({ status: filterStatus || undefined }),
  })

  const { data: accountsData } = useQuery({
    queryKey: ['coa'],
    queryFn: () => coaApi.getAll({ is_active: true }),
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => journalsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journals'] })
      setShowCreateModal(false)
      resetForm()
    },
  })

  const journals = (journalsData as any)?.journals || []
  const accounts = (accountsData as any)?.accounts || []

  function handleSubmit() {
    const totalDebit = lines.reduce((sum, l) => sum + (l.debit_amount || 0), 0)
    const totalCredit = lines.reduce((sum, l) => sum + (l.credit_amount || 0), 0)

    if (Math.abs(totalDebit - totalCredit) < 0.01) {
      createMutation.mutate({
        transaction_date: formStore.transaction_date,
        description: formStore.description,
        reference_number: formStore.reference_number,
        journal_type: formStore.journal_type,
        lines: lines.map((l, i) => ({
          ...l,
          line_number: i + 1,
        })),
      })
    }
  }

  const isBalanced = () => {
    const totalDebit = lines.reduce((sum, l) => sum + (l.debit_amount || 0), 0)
    const totalCredit = lines.reduce((sum, l) => sum + (l.credit_amount || 0), 0)
    return Math.abs(totalDebit - totalCredit) < 0.01
  }

  const totalDebit = lines.reduce((sum, l) => sum + (l.debit_amount || 0), 0)
  const totalCredit = lines.reduce((sum, l) => sum + (l.credit_amount || 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Journal Entries</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
          data-testid="new-journal-button"
        >
          <Plus className="h-4 w-4" />
          New Journal
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex gap-4">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            <option value="">All Status</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : journals.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No journal entries yet</h3>
          <p className="text-gray-500 mb-4">Create your first journal entry</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
            data-testid="create-journal-entry-button"
          >
            Create Journal Entry
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Document
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Description
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Debit
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Credit
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {journals.map((journal: any) => (
                <tr key={journal.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <Link href={`/journals/${journal.id}`}>
                      <span className="text-sm font-medium text-primary hover:underline">
                        {journal.document_number}
                      </span>
                    </Link>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{journal.transaction_date}</td>
                  <td className="px-6 py-4 text-sm text-gray-900">{journal.description}</td>
                  <td className="px-6 py-4 text-sm text-gray-900 text-right">
                    {journal.total_debit?.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900 text-right">
                    {journal.total_credit?.toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={clsx(
                        'text-xs px-2 py-1 rounded-full',
                        journal.status === 'posted'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-yellow-100 text-yellow-700'
                      )}
                    >
                      {journal.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/journals/${journal.id}`}
                      className="text-sm text-primary hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreateModal && (
        <CreateModal
          formStore={formStore}
          lines={lines}
          accounts={accounts}
          onClose={() => {
            setShowCreateModal(false)
            resetForm()
          }}
          onSubmit={handleSubmit}
          loading={createMutation.isPending}
          error={createMutation.error?.message}
          totalDebit={totalDebit}
          totalCredit={totalCredit}
          isBalanced={isBalanced()}
        />
      )}
    </div>
  )
}

function CreateModal({
  formStore,
  lines,
  accounts,
  onClose,
  onSubmit,
  loading,
  error,
  totalDebit,
  totalCredit,
  isBalanced,
}: {
  formStore: any
  lines: any[]
  accounts: any[]
  onClose: () => void
  onSubmit: () => void
  loading: boolean
  error?: string
  totalDebit: number
  totalCredit: number
  isBalanced: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-4xl my-8">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">New Journal Entry</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 text-red-800 text-sm rounded-md">{error}</div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Transaction Date *
              </label>
              <input
                type="date"
                value={formStore.transaction_date}
                onChange={(e) => formStore.setTransactionDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                required
                data-testid="journal-date-input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Journal Type *
              </label>
              <select
                value={formStore.journal_type}
                onChange={(e) => formStore.setJournalType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                data-testid="journal-type-select"
              >
                <option value="general">General</option>
                <option value="purchase">Purchase</option>
                <option value="sales">Sales</option>
                <option value="payment">Payment</option>
                <option value="receipt">Receipt</option>
                <option value="adjustment">Adjustment</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reference
              </label>
              <input
                type="text"
                value={formStore.reference_number}
                onChange={(e) => formStore.setReferenceNumber(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                data-testid="journal-reference-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description *
            </label>
            <input
              type="text"
              value={formStore.description}
              onChange={(e) => formStore.setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
              data-testid="journal-description-input"
            />
          </div>

          {/* Journal Lines */}
          <div className="border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Account</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Description</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 w-32">Debit</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 w-32">Credit</th>
                  <th className="px-4 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {lines.map((line, index) => (
                  <tr key={index}>
                    <td className="px-4 py-2">
                      <select
                        value={line.account_id || ''}
                        onChange={(e) =>
                          formStore.updateLine(index, {
                            account_id: e.target.value ? parseInt(e.target.value) : null,
                          })
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                        data-testid={`journal-account-select-${index}`}
                      >
                        <option value="">Select Account</option>
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.account_number} - {acc.account_name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={line.description || ''}
                        onChange={(e) =>
                          formStore.updateLine(index, { description: e.target.value })
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                        data-testid={`journal-line-description-${index}`}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.debit_amount || ''}
                        onChange={(e) =>
                          formStore.updateLine(index, {
                            debit_amount: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm text-right"
                        data-testid={`journal-debit-input-${index}`}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.credit_amount || ''}
                        onChange={(e) =>
                          formStore.updateLine(index, {
                            credit_amount: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm text-right"
                        data-testid={`journal-credit-input-${index}`}
                      />
                    </td>
                    <td className="px-4 py-2">
                      {lines.length > 2 && (
                        <button
                          onClick={() => formStore.removeLine(index)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t border-gray-200">
                <tr>
                  <td colSpan={2} className="px-4 py-2 text-right font-medium text-sm">
                    Totals:
                  </td>
                  <td className="px-4 py-2 text-right font-medium text-sm">
                    {totalDebit.toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-right font-medium text-sm">
                    {totalCredit.toFixed(2)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
            <button
              onClick={formStore.addLine}
              className="w-full py-2 text-sm text-primary hover:bg-gray-50 border-t border-gray-200"
              data-testid="journal-add-line-button"
            >
              + Add Line
            </button>
          </div>

          <div
            className={clsx(
              'flex items-center gap-2 p-3 rounded-md text-sm',
              isBalanced ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
            )}
          >
            {isBalanced ? (
              <Check className="h-4 w-4" />
            ) : (
              <X className="h-4 w-4" />
            )}
            <span>
              {isBalanced
                ? 'Journal is balanced'
                : `Journal is not balanced (difference: ${(totalDebit - totalCredit).toFixed(2)})`}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-3 p-4 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
            disabled={loading}
            data-testid="journal-cancel-button"
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={loading || !isBalanced}
            className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
            data-testid="journal-submit-button"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Journal'}
          </button>
        </div>
      </div>
    </div>
  )
}
