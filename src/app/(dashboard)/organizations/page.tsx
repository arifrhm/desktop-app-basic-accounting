'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { organizationsApi, setCurrentOrganization } from '@/lib/api'
import { Plus, Loader2, Building2, Trash2, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { clsx } from 'clsx'
import { useAuthStore } from '@/lib/store'

export default function OrganizationsPage() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const { setAuth, user, sessionId } = useAuthStore()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    legal_name: '',
    city: '',
    country: '',
    currency: 'USD',
    fiscal_year_start_month: 1,
  })

  const { data: orgsData, isLoading, error } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => organizationsApi.getAll(),
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => organizationsApi.create(data),
    onSuccess: async (createdOrg) => {
      // Refetch organizations to get the updated list
      queryClient.invalidateQueries({ queryKey: ['organizations'] })
      const { data: orgsData } = await queryClient.fetchQuery({
        queryKey: ['organizations'],
        queryFn: () => organizationsApi.getAll(),
      }) as { data: any }

      const organizations = (orgsData as any)?.organizations || []
      const currentOrganization = organizations.find((o: any) => (o as any)?.id === (createdOrg as any)?.id) || createdOrg

      // Transform organization data to match frontend expectations
      const transformedOrgs = organizations.map((org: any) => ({
        ...(org as any),
        id: (org as any)?.organization_id || (org as any)?.id,
        name: (org as any)?.organization_name || (org as any)?.name,
      }))

      const transformedCurrentOrg = currentOrganization ? {
        ...(currentOrganization as any),
        id: (currentOrganization as any)?.organization_id || (currentOrganization as any)?.id,
        name: (currentOrganization as any)?.organization_name || (currentOrganization as any)?.name,
      } : null

      // Update auth store with the new organization (preserve sessionId)
      setAuth(user, transformedOrgs, transformedCurrentOrg, sessionId)

      // Set current organization in API client for subsequent requests
      setCurrentOrganization(transformedCurrentOrg?.id || transformedCurrentOrg?.organization_id || null)

      setShowCreateModal(false)
      resetForm()
      // Redirect to dashboard after creating organization
      router.push('/dashboard')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => organizationsApi.update(id, { status: 'inactive' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] })
    },
  })

  const organizations = (orgsData as any)?.organizations || []

  function resetForm() {
    setFormData({
      name: '',
      legal_name: '',
      city: '',
      country: '',
      currency: 'USD',
      fiscal_year_start_month: 1,
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    createMutation.mutate(formData)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Organizations</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          New Organization
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
          <p className="font-medium">Error loading organizations</p>
          <p className="text-sm">{error?.message || 'Unknown error'}</p>
        </div>
      ) : organizations.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No organizations yet</h3>
          <p className="text-gray-500 mb-4">Create your first organization to get started</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
          >
            Create Organization
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {organizations.map((org: any) => (
            <OrganizationCard
              key={org.id}
              org={org}
              onDelete={() => deleteMutation.mutate(org.id)}
            />
          ))}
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

function OrganizationCard({
  org,
  onDelete,
}: {
  org: any
  onDelete: () => void
}) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{org.name}</h3>
            <p className="text-sm text-gray-500">{org.legal_name}</p>
          </div>
        </div>
        <span
          className={clsx(
            'text-xs px-2 py-1 rounded-full',
            org.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
          )}
        >
          {org.status}
        </span>
      </div>

      <div className="space-y-2 text-sm text-gray-600 mb-4">
        <p>
          <span className="font-medium">Location:</span> {org.city}, {org.country}
        </p>
        <p>
          <span className="font-medium">Currency:</span> {org.currency}
        </p>
        <p>
          <span className="font-medium">Fiscal Year:</span> Month {org.fiscal_year_start_month}
        </p>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <Link
          href={`/organizations/${org.id}`}
          className="flex items-center gap-1 text-sm text-primary hover:underline"
        >
          <Users className="h-4 w-4" />
          Manage
        </Link>
        <button
          onClick={onDelete}
          className="text-sm text-red-600 hover:text-red-700"
        >
          Delete
        </button>
      </div>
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
          <h2 className="text-lg font-semibold">Create Organization</h2>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-800 text-sm rounded-md">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => onChange({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Legal Name *</label>
            <input
              type="text"
              value={formData.legal_name}
              onChange={(e) => onChange({ ...formData, legal_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => onChange({ ...formData, city: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Country *</label>
              <input
                type="text"
                value={formData.country}
                onChange={(e) => onChange({ ...formData, country: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Currency *</label>
              <select
                value={formData.currency}
                onChange={(e) => onChange({ ...formData, currency: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                required
              >
                <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
                <option value="GBP">GBP - British Pound</option>
                <option value="JPY">JPY - Japanese Yen</option>
                <option value="IDR">IDR - Indonesian Rupiah</option>
                <option value="SGD">SGD - Singapore Dollar</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fiscal Year Start *
              </label>
              <select
                value={formData.fiscal_year_start_month}
                onChange={(e) =>
                  onChange({ ...formData, fiscal_year_start_month: parseInt(e.target.value) })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                required
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2000, i, 1).toLocaleString('default', { month: 'long' })}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
