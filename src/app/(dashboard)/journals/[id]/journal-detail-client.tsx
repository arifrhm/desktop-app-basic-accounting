'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { journalsApi } from '@/lib/api'
import { Loader2, ArrowLeft, Check, RotateCcw, Trash2 } from 'lucide-react'
import { clsx } from 'clsx'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'

export function JournalDetailPageClient() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const queryClient = useQueryClient()

  const { data: journal, isLoading } = useQuery({
    queryKey: ['journal', id],
    queryFn: () => journalsApi.getById(parseInt(id || '0')),
    enabled: !!id,
  })

  const postMutation = useMutation({
    mutationFn: () => journalsApi.post(parseInt(id || '0')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal', id] })
      queryClient.invalidateQueries({ queryKey: ['journals'] })
    },
  })

  const reverseMutation = useMutation({
    mutationFn: (reason?: string) => journalsApi.reverse(parseInt(id || '0'), reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal', id] })
      queryClient.invalidateQueries({ queryKey: ['journals'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => journalsApi.delete(parseInt(id || '0')),
    onSuccess: () => {
      router.push('/journals')
    },
  })

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  if (!journal) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-medium text-gray-900">Journal not found</h2>
        <Link href="/journals" className="text-primary hover:underline">
          Back to journals
        </Link>
      </div>
    )
  }

  const isPosted = (journal as any)?.status === 'posted'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/journals"
            className="p-2 hover:bg-gray-100 rounded-md"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{(journal as any).document_number}</h1>
            <p className="text-sm text-gray-500">{(journal as any).description}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {(journal as any).status === 'draft' && (
            <>
              <button
                onClick={() => postMutation.mutate()}
                disabled={postMutation.isPending}
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                Post Journal
              </button>
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to delete this journal?')) {
                    deleteMutation.mutate()
                  }
                }}
                disabled={deleteMutation.isPending}
                className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 py-2 rounded-md"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </>
          )}

          {isPosted && (
            <button
              onClick={() => {
                const reason = prompt('Enter reason for reversal (optional):')
                reverseMutation.mutate(reason || undefined)
              }}
              disabled={reverseMutation.isPending}
              className="flex items-center gap-2 border border-gray-300 px-4 py-2 rounded-md hover:bg-gray-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reverse
            </button>
          )}
        </div>
      </div>

      {/* Journal Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Journal Lines */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold">Journal Lines</h2>
            </div>
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Account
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
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {(journal as any).lines?.map((line: any) => (
                  <tr key={line.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {line.account_number} - {line.account_name}
                        </p>
                        <p className="text-xs text-gray-500">{line.account_type}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {line.description || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 text-right">
                      {line.debit_amount > 0 ? line.debit_amount.toFixed(2) : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 text-right">
                      {line.credit_amount > 0 ? line.credit_amount.toFixed(2) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t border-gray-200">
                <tr>
                  <td colSpan={2} className="px-6 py-3 text-right font-medium text-sm">
                    Totals:
                  </td>
                  <td className="px-6 py-3 text-right font-medium text-sm">
                    {(journal as any).total_debit?.toFixed(2) || '0.00'}
                  </td>
                  <td className="px-6 py-3 text-right font-medium text-sm">
                    {(journal as any).total_credit?.toFixed(2) || '0.00'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          {/* Status Card */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-4">Status</h3>
            <div className="flex items-center justify-between">
              <span
                className={clsx(
                  'px-3 py-1 rounded-full text-sm font-medium',
                  isPosted
                    ? 'bg-green-100 text-green-700'
                    : 'bg-yellow-100 text-yellow-700'
                )}
              >
                {(journal as any).status}
              </span>
            </div>
          </div>

          {/* Details Card */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-4">Details</h3>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-gray-500">Transaction Date</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {(journal as any).transaction_date}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Journal Type</dt>
                <dd className="text-sm font-medium text-gray-900 capitalize">
                  {(journal as any).journal_type}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Reference</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {(journal as any).reference_number || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Created By</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {(journal as any).created_by_name || '-'}
                </dd>
              </div>
              {isPosted && (
                <>
                  <div>
                    <dt className="text-xs text-gray-500">Posted At</dt>
                    <dd className="text-sm font-medium text-gray-900">
                      {(journal as any).posted_at ? new Date((journal as any).posted_at).toLocaleString() : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-500">Posted By</dt>
                    <dd className="text-sm font-medium text-gray-900">
                      {(journal as any).posted_by_name || '-'}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  )
}
