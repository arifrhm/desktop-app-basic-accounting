'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { coaApi } from '@/lib/api'
import { Plus, Loader2, Edit, Trash2, Search, BookOpen } from 'lucide-react'
import { clsx } from 'clsx'

export default function COAPage() {
  const queryClient = useQueryClient()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<string>('')
  const [formData, setFormData] = useState({
    account_number: '',
    account_name: '',
    account_type: 'asset',
    description: '',
  })

  const { data: accountsData, isLoading } = useQuery({
    queryKey: ['coa', { search: searchTerm, account_type: filterType }],
    queryFn: () => coaApi.getAll({ search: searchTerm, account_type: filterType || undefined }),
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => coaApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa'] })
      setShowCreateModal(false)
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => coaApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa'] })
    },
  })

  const initMutation = useMutation({
    mutationFn: () => coaApi.initializeDefault(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa'] })
    },
  })

  const accounts = (accountsData as any)?.accounts || []

  function resetForm() {
    setFormData({
      account_number: '',
      account_name: '',
      account_type: 'asset',
      description: '',
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    createMutation.mutate(formData)
  }

  const accountTypes = [
    { value: 'asset', label: 'Asset', color: 'blue' },
    { value: 'liability', label: 'Liability', color: 'red' },
    { value: 'equity', label: 'Equity', color: 'green' },
    { value: 'revenue', label: 'Revenue', color: 'purple' },
    { value: 'expense', label: 'Expense', color: 'orange' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Chart of Accounts</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={() => initMutation.mutate()}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
            data-testid="init-coa-button"
          >
            <BookOpen className="h-4 w-4" />
            Initialize Default
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
            data-testid="new-account-button"
          >
            <Plus className="h-4 w-4" />
            New Account
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name or number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            <option value="">All Types</option>
            {accountTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : accounts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No accounts yet</h3>
          <p className="text-gray-500 mb-4">
            Create your first account or initialize with default accounts
          </p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
              data-testid="create-account-button-empty"
            >
              Create Account
            </button>
            <button
              onClick={() => initMutation.mutate()}
              className="border border-gray-300 px-4 py-2 rounded-md hover:bg-gray-50"
              data-testid="init-coa-button-empty"
            >
              Initialize Defaults
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Balance Type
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
              {accounts.map((account: any) => {
                const typeInfo = accountTypes.find((t) => t.value === account.account_type)
                return (
                  <tr key={account.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      {account.account_number}
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {account.account_name}
                        </p>
                        {account.description && (
                          <p className="text-xs text-gray-500">{account.description}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={clsx(
                          'text-xs px-2 py-1 rounded-full',
                          {
                            'bg-blue-100 text-blue-700': typeInfo?.color === 'blue',
                            'bg-red-100 text-red-700': typeInfo?.color === 'red',
                            'bg-green-100 text-green-700': typeInfo?.color === 'green',
                            'bg-purple-100 text-purple-700': typeInfo?.color === 'purple',
                            'bg-orange-100 text-orange-700': typeInfo?.color === 'orange',
                          }
                        )}
                      >
                        {typeInfo?.label || account.account_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 capitalize">
                      {account.balance_type}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={clsx(
                          'text-xs px-2 py-1 rounded-full',
                          account.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-700'
                        )}
                      >
                        {account.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => deleteMutation.mutate(account.id)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreateModal && (
        <CreateModal
          formData={formData}
          onChange={setFormData}
          onSubmit={handleSubmit}
          onCancel={() => {
            setShowCreateModal(false)
            resetForm()
          }}
          loading={createMutation.isPending}
          error={createMutation.error?.message}
        />
      )}
    </div>
  )
}

function CreateModal({
  formData,
  onChange,
  onSubmit,
  onCancel,
  loading,
  error,
}: {
  formData: any
  onChange: (data: any) => void
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
  loading: boolean
  error?: string
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Create Account</h2>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 space-y-4" data-testid="account-form">
          {error && (
            <div className="p-3 bg-red-50 text-red-800 text-sm rounded-md">{error}</div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Account Number *
              </label>
              <input
                type="text"
                value={formData.account_number}
                onChange={(e) => onChange({ ...formData, account_number: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                required
                data-testid="account-number-input"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Account Name *
              </label>
              <input
                type="text"
                value={formData.account_name}
                onChange={(e) => onChange({ ...formData, account_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                required
                data-testid="account-name-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Account Type *
            </label>
            <select
              value={formData.account_type}
              onChange={(e) => onChange({ ...formData, account_type: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
              required
              data-testid="account-type-select"
            >
              <option value="asset">Asset</option>
              <option value="liability">Liability</option>
              <option value="equity">Equity</option>
              <option value="revenue">Revenue</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => onChange({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
              data-testid="account-description-input"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
              disabled={loading}
              data-testid="account-cancel-button"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50"
              data-testid="account-submit-button"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
