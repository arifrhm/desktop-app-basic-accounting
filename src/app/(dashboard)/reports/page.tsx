'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '@/lib/api'
import { BarChart3, Loader2, Download } from 'lucide-react'
import { clsx } from 'clsx'

export default function ReportsPage() {
  const [reportType, setReportType] = useState<'balance-sheet' | 'income-statement' | 'cash-flow'>('balance-sheet')
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0])
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0])
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0])

  const { data: balanceSheet, isLoading: balanceSheetLoading } = useQuery({
    queryKey: ['reports', 'balance-sheet', asOfDate],
    queryFn: () => reportsApi.getBalanceSheet(asOfDate),
    enabled: reportType === 'balance-sheet',
  })

  const { data: incomeStatement, isLoading: incomeLoading } = useQuery({
    queryKey: ['reports', 'income-statement', startDate, endDate],
    queryFn: () => reportsApi.getIncomeStatement(startDate, endDate),
    enabled: reportType === 'income-statement',
  })

  const { data: cashFlow, isLoading: cashFlowLoading } = useQuery({
    queryKey: ['reports', 'cash-flow', startDate, endDate],
    queryFn: () => reportsApi.getCashFlow(startDate, endDate),
    enabled: reportType === 'cash-flow',
  })

  const isLoading = balanceSheetLoading || incomeLoading || cashFlowLoading

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Financial Reports</h1>
      </div>

      {/* Report Type Selector */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Report Type
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="balance-sheet">Balance Sheet</option>
              <option value="income-statement">Income Statement</option>
              <option value="cash-flow">Cash Flow Statement</option>
            </select>
          </div>

          {reportType === 'balance-sheet' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                As Of Date
              </label>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
          )}

          {(reportType === 'income-statement' || reportType === 'cash-flow') && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {reportType === 'balance-sheet' && balanceSheet && (
            <BalanceSheetReport data={balanceSheet} asOfDate={asOfDate} />
          )}

          {reportType === 'income-statement' && incomeStatement && (
            <IncomeStatementReport data={incomeStatement} startDate={startDate} endDate={endDate} />
          )}

          {reportType === 'cash-flow' && cashFlow && (
            <CashFlowReport data={cashFlow} startDate={startDate} endDate={endDate} />
          )}
        </div>
      )}
    </div>
  )
}

function BalanceSheetReport({ data, asOfDate }: { data: any; asOfDate: string }) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Balance Sheet</h2>
          <p className="text-sm text-gray-500">As of {new Date(asOfDate).toLocaleDateString()}</p>
        </div>
        <button className="flex items-center gap-2 text-primary hover:underline">
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-200">
            Assets
          </h3>

          <div className="space-y-4">
            {data.assets.current.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Current Assets</p>
                {data.assets.current.map((account: any) => (
                  <div key={account.id} className="flex justify-between text-sm py-1">
                    <span className="text-gray-600">{account.account_name}</span>
                    <span className="font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                  </div>
                ))}
              </div>
            )}

            {data.assets.non_current.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Non-Current Assets</p>
                {data.assets.non_current.map((account: any) => (
                  <div key={account.id} className="flex justify-between text-sm py-1">
                    <span className="text-gray-600">{account.account_name}</span>
                    <span className="font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between font-semibold pt-2 border-t border-gray-200">
              <span>Total Assets</span>
              <span>${data.assets.total?.toFixed(2) || '0.00'}</span>
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-200">
            Liabilities & Equity
          </h3>

          <div className="space-y-4">
            {data.liabilities.current.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Current Liabilities</p>
                {data.liabilities.current.map((account: any) => (
                  <div key={account.id} className="flex justify-between text-sm py-1">
                    <span className="text-gray-600">{account.account_name}</span>
                    <span className="font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                  </div>
                ))}
              </div>
            )}

            {data.liabilities.non_current.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Non-Current Liabilities</p>
                {data.liabilities.non_current.map((account: any) => (
                  <div key={account.id} className="flex justify-between text-sm py-1">
                    <span className="text-gray-600">{account.account_name}</span>
                    <span className="font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between font-medium pt-2 border-t border-gray-200">
              <span>Total Liabilities</span>
              <span>${data.liabilities.total?.toFixed(2) || '0.00'}</span>
            </div>

            {data.equity.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Equity</p>
                {data.equity.map((account: any) => (
                  <div key={account.id} className="flex justify-between text-sm py-1">
                    <span className="text-gray-600">{account.account_name}</span>
                    <span className="font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between font-semibold pt-2 border-t border-gray-200">
              <span>Total Liabilities & Equity</span>
              <span>${(data.liabilities.total + data.total_equity)?.toFixed(2) || '0.00'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function IncomeStatementReport({
  data,
  startDate,
  endDate,
}: {
  data: any
  startDate: string
  endDate: string
}) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Income Statement</h2>
          <p className="text-sm text-gray-500">
            For period {new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}
          </p>
        </div>
        <button className="flex items-center gap-2 text-primary hover:underline">
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      <div className="max-w-xl mx-auto">
        <div className="space-y-4">
          {data.revenue.length > 0 && (
            <div>
              <p className="font-medium text-gray-700 mb-2">Revenue</p>
              {data.revenue.map((account: any) => (
                <div key={account.id} className="flex justify-between text-sm py-1">
                  <span className="text-gray-600">{account.account_name}</span>
                  <span className="text-green-600 font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                </div>
              ))}
              <div className="flex justify-between font-medium pt-1 border-t border-gray-200">
                <span>Total Revenue</span>
                <span className="text-green-600">${data.total_revenue?.toFixed(2) || '0.00'}</span>
              </div>
            </div>
          )}

          {data.expenses.length > 0 && (
            <div>
              <p className="font-medium text-gray-700 mb-2">Expenses</p>
              {data.expenses.map((account: any) => (
                <div key={account.id} className="flex justify-between text-sm py-1">
                  <span className="text-gray-600">{account.account_name}</span>
                  <span className="text-red-600 font-medium">${account.balance?.toFixed(2) || '0.00'}</span>
                </div>
              ))}
              <div className="flex justify-between font-medium pt-1 border-t border-gray-200">
                <span>Total Expenses</span>
                <span className="text-red-600">${data.total_expenses?.toFixed(2) || '0.00'}</span>
              </div>
            </div>
          )}

          <div className="flex justify-between font-bold text-lg pt-4 border-t-2 border-gray-300">
            <span>Net Income</span>
            <span className={data.net_income >= 0 ? 'text-green-600' : 'text-red-600'}>
              ${data.net_income?.toFixed(2) || '0.00'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function CashFlowReport({ data, startDate, endDate }: { data: any; startDate: string; endDate: string }) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Cash Flow Statement</h2>
          <p className="text-sm text-gray-500">
            For period {new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}
          </p>
        </div>
        <button className="flex items-center gap-2 text-primary hover:underline">
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      <div className="max-w-xl mx-auto">
        <div className="space-y-2">
          {data.movements && data.movements.length > 0 ? (
            data.movements.map((movement: any, index: number) => (
              <div key={index} className="flex justify-between text-sm py-2 border-b border-gray-100">
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{movement.description}</p>
                  <p className="text-xs text-gray-500">{movement.transaction_date}</p>
                </div>
                <span
                  className={clsx(
                    'font-medium',
                    movement.movement >= 0 ? 'text-green-600' : 'text-red-600'
                  )}
                >
                  {movement.movement >= 0 ? '+' : ''}${movement.movement?.toFixed(2) || '0.00'}
                </span>
              </div>
            ))
          ) : (
            <p className="text-center text-gray-500 py-4">No cash movements in this period</p>
          )}

          <div className="flex justify-between font-bold text-lg pt-4 border-t-2 border-gray-300">
            <span>Net Cash Flow</span>
            <span className={data.net_cash_flow >= 0 ? 'text-green-600' : 'text-red-600'}>
              {data.net_cash_flow >= 0 ? '+' : ''}${data.net_cash_flow?.toFixed(2) || '0.00'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
