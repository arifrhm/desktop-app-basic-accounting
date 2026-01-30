'use client'

import { useQuery } from '@tanstack/react-query'
import { organizationsApi } from '@/lib/api'
import { Loader2, ArrowLeft, Users, Building2, Settings } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'

export function OrganizationDetailPageClient() {
  const params = useParams()
  const id = params.id as string

  const { data: organization, isLoading } = useQuery({
    queryKey: ['organization', id],
    queryFn: () => organizationsApi.getById(parseInt(id || '0')),
    enabled: !!id,
  })

  const { data: usersData } = useQuery({
    queryKey: ['organization-users', id],
    queryFn: () => organizationsApi.getUsers(parseInt(id || '0')),
    enabled: !!id,
  })

  const users = (usersData as any)?.users || []

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  if (!organization) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-medium text-gray-900">Organization not found</h2>
        <Link href="/organizations" className="text-primary hover:underline">
          Back to organizations
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/organizations"
          className="p-2 hover:bg-gray-100 rounded-md"
        >
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{(organization as any).name}</h1>
          <p className="text-sm text-gray-500">{(organization as any).legal_name}</p>
        </div>
        <Link
          href={`/organizations/${(organization as any).id}/settings`}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Organization Details */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold mb-4">Organization Details</h2>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-gray-500">Currency</dt>
                <dd className="font-medium">{(organization as any).currency}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Fiscal Year Start</dt>
                <dd className="font-medium">Month {(organization as any).fiscal_year_start_month}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">City</dt>
                <dd className="font-medium">{(organization as any).city}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Country</dt>
                <dd className="font-medium">{(organization as any).country}</dd>
              </div>
              {(organization as any).tax_id && (
                <div>
                  <dt className="text-sm text-gray-500">Tax ID</dt>
                  <dd className="font-medium">{(organization as any).tax_id}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Quick Links */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold mb-4">Quick Links</h2>
            <div className="grid grid-cols-2 gap-4">
              <QuickLink href="/coa" icon="📒" label="Chart of Accounts" />
              <QuickLink href="/journals" icon="📝" label="Journal Entries" />
              <QuickLink href="/budgets" icon="💰" label="Budgets" />
              <QuickLink href="/reports" icon="📊" label="Reports" />
            </div>
          </div>
        </div>

        {/* Members */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Users className="h-5 w-5" />
              Members
            </h2>
            <span className="text-sm text-gray-500">{users.length}</span>
          </div>

          <div className="space-y-3">
            {users.map((user: any) => (
              <div
                key={user.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-gray-50"
              >
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-medium text-primary">
                    {user.full_name?.charAt(0) || 'U'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {user.full_name}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                </div>
                <span className="text-xs px-2 py-1 rounded-full bg-gray-200 text-gray-700 capitalize">
                  {user.role}
                </span>
              </div>
            ))}

            {users.length === 0 && (
              <p className="text-center text-gray-500 text-sm py-4">No members yet</p>
            )}
          </div>

          <Link
            href={`/organizations/${(organization as any).id}/members`}
            className="mt-4 block text-center text-sm text-primary hover:underline"
          >
            Manage Members
          </Link>
        </div>
      </div>
    </div>
  )
}

function QuickLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary hover:bg-primary/5 transition-colors"
    >
      <span className="text-2xl">{icon}</span>
      <span className="font-medium text-gray-900">{label}</span>
    </Link>
  )
}
