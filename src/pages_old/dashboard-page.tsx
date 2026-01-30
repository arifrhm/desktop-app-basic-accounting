import { useQuery } from '@tanstack/react-query'
import { journalsApi, budgetsApi, contactsApi } from '@/lib/api'
import {
  FileText,
  Wallet,
  Users,
  TrendingUp,
  TrendingDown,
  Loader2,
  Plus,
  Building2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCurrentOrganization } from '@/hooks/use-auth'

export function DashboardPage() {
  console.log('=== DashboardPage RENDERED ===')

  const { organization } = useCurrentOrganization()

  // Debug: Log organization data
  console.log('DashboardPage - organization:', organization)

  // If no organization, show message to create one
  if (!organization) {
    console.log('DashboardPage - No organization, showing welcome message')
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center max-w-md">
          <Building2 className="h-16 w-16 text-primary mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome to Accounting!</h2>
          <p className="text-gray-600 mb-6">
            To get started, please create an organization first.
          </p>
          <Link
            to="/organizations"
            className="inline-block bg-primary text-white px-6 py-3 rounded-lg hover:bg-primary/90"
          >
            Create Organization
          </Link>
        </div>
      </div>
    )
  }

  const { data: journalsData, isLoading: journalsLoading, error: journalsError } = useQuery({
    queryKey: ['journals', 'recent'],
    queryFn: () => journalsApi.getAll({ limit: 5 }),
  })

  const { data: budgetsData, error: budgetsError } = useQuery({
    queryKey: ['budgets', 'active'],
    queryFn: () => budgetsApi.getAll({ status: 'active' }),
  })

  const { data: contactsData, error: contactsError } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => contactsApi.getAll(),
  })

  // Show error if any API call fails
  const error = journalsError || budgetsError || contactsError

  const journals = (journalsData as any)?.journals || []
  const budgets = (budgetsData as any)?.budgets || []
  const contacts = (contactsData as any)?.contacts || []

  // Debug: Log query states
  console.log('DashboardPage - journalsData:', journalsData)
  console.log('DashboardPage - budgetsData:', budgetsData)
  console.log('DashboardPage - contactsData:', contactsData)
  console.log('DashboardPage - error:', error)

  const totalDebit = journals.reduce((sum: number, j: any) => sum + (j.total_debit || 0), 0)
  const totalCredit = journals.reduce((sum: number, j: any) => sum + (j.total_credit || 0), 0)

  console.log('DashboardPage - About to render dashboard content')
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
          <p className="font-medium">Error loading dashboard data</p>
          <p className="text-sm">{error?.message || 'Unknown error'}</p>
        </div>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Journals"
          value={(journalsData as any)?.total || 0}
          icon={FileText}
          color="blue"
          link="/journals"
        />
        <StatCard
          title="Active Budgets"
          value={budgets.length}
          icon={Wallet}
          color="green"
          link="/budgets"
        />
        <TotalCard
          title="Total Debit"
          value={totalDebit}
          icon={TrendingUp}
          color="green"
        />
        <TotalCard
          title="Total Credit"
          value={totalCredit}
          icon={TrendingDown}
          color="red"
        />
      </div>

      {/* Quick actions */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <QuickActionLink to="/journals/new" label="New Journal Entry" icon={FileText} />
          <QuickActionLink to="/coa/new" label="New Account" icon={FileText} />
          <QuickActionLink to="/budgets/new" label="New Budget" icon={Wallet} />
          <QuickActionLink to="/contacts/new" label="New Contact" icon={Users} />
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Journals */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Journals</h2>
            <Link to="/journals" className="text-sm text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-gray-200">
            {journalsLoading ? (
              <div className="p-4 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
              </div>
            ) : journals.length === 0 ? (
              <p className="p-4 text-center text-gray-500 text-sm">No journals yet</p>
            ) : (
              journals.map((journal: any) => (
                <div key={journal.id} className="p-4 hover:bg-gray-50">
                  <Link to={`/journals/${journal.id}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{journal.description}</p>
                        <p className="text-xs text-gray-500">{journal.document_number}</p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-sm font-medium ${
                            journal.status === 'posted' ? 'text-green-600' : 'text-yellow-600'
                          }`}
                        >
                          {journal.status}
                        </p>
                        <p className="text-xs text-gray-500">{journal.transaction_date}</p>
                      </div>
                    </div>
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Contacts */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Contacts</h2>
            <Link to="/contacts" className="text-sm text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-gray-200">
            {contacts.length === 0 ? (
              <p className="p-4 text-center text-gray-500 text-sm">No contacts yet</p>
            ) : (
              contacts.map((contact: any) => (
                <div key={contact.id} className="p-4 hover:bg-gray-50">
                  <Link to={`/contacts/${contact.id}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{contact.name}</p>
                        <p className="text-xs text-gray-500">{contact.email || 'No email'}</p>
                      </div>
                      <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                        {contact.contact_type}
                      </span>
                    </div>
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  link,
}: {
  title: string
  value: number
  icon: any
  color: string
  link?: string
}) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    red: 'bg-red-50 text-red-600',
    yellow: 'bg-yellow-50 text-yellow-600',
  }

  const content = (
    <>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color as keyof typeof colorClasses]}`}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </>
  )

  if (link) {
    return (
      <Link to={link} className="block bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
        {content}
      </Link>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      {content}
    </div>
  )
}

function TotalCard({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string
  value: number
  icon: any
  color: string
}) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    red: 'bg-red-50 text-red-600',
    yellow: 'bg-yellow-50 text-yellow-600',
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">
            {value.toLocaleString('en-US', {
              style: 'currency',
              currency: 'USD',
              minimumFractionDigits: 2,
            })}
          </p>
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color as keyof typeof colorClasses]}`}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  )
}

function QuickActionLink({
  to,
  label,
  icon: Icon,
}: {
  to: string
  label: string
  icon: any
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2 p-4 rounded-lg border-2 border-dashed border-gray-300 hover:border-primary hover:bg-primary/5 transition-colors"
    >
      <Icon className="h-6 w-6 text-gray-400" />
      <span className="text-sm text-gray-600">{label}</span>
    </Link>
  )
}
