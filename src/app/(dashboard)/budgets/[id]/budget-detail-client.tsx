'use client'

import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { budgetsApi } from '@/lib/api'
import { Loader2, ArrowLeft, Wallet } from 'lucide-react'
import Link from 'next/link'

export function BudgetDetailPageClient() {
  const params = useParams()
  const router = useRouter()
  const id = parseInt(params.id as string)

  const { data: budgetData, isLoading, error } = useQuery({
    queryKey: ['budget', id],
    queryFn: () => budgetsApi.getById(id),
    enabled: !isNaN(id),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
        <p className="font-medium">Error loading budget</p>
        <p className="text-sm">{(error as Error).message}</p>
      </div>
    )
  }

  // The API returns the budget object directly, not wrapped in a budget property
  const budget = budgetData as any

  if (!budget) {
    return (
      <div className="text-center py-12">
        <Wallet className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Budget not found</h3>
        <Link href="/budgets" className="text-primary hover:underline">
          Back to Budgets
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/budgets"
          className="p-2 hover:bg-gray-100 rounded-md"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{budget.name}</h1>
          <p className="text-sm text-gray-500">Fiscal Year {budget.fiscal_year}</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sm text-gray-600">Status</p>
            <p className="font-medium capitalize">{budget.status}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Total Budgeted</p>
            <p className="font-medium">${budget.total_budgeted?.toFixed(2) || '0.00'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Total Actual</p>
            <p className="font-medium">${budget.total_actual?.toFixed(2) || '0.00'}</p>
          </div>
        </div>

        {budget.lines && budget.lines.length > 0 && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold mb-4">Budget Lines</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2">Account</th>
                    <th className="text-right py-2">Budgeted</th>
                    <th className="text-right py-2">Actual</th>
                    <th className="text-right py-2">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {budget.lines.map((line: any, index: number) => {
                    const variance = (line.budgeted_amount || 0) - (line.actual_amount || 0)
                    return (
                      <tr key={index} className="border-b border-gray-100">
                        <td className="py-2">{line.account_name || 'N/A'}</td>
                        <td className="text-right py-2">${line.budgeted_amount?.toFixed(2) || '0.00'}</td>
                        <td className="text-right py-2">${line.actual_amount?.toFixed(2) || '0.00'}</td>
                        <td className={`text-right py-2 ${variance < 0 ? 'text-red-600' : 'text-green-600'}`}>
                          ${variance.toFixed(2)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
