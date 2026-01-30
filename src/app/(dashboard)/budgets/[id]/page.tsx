import { BudgetDetailPageClient } from './budget-detail-client'

// Generate static params for export
// For static export with dynamic routes, we generate a catch-all route
// The actual data fetching happens client-side via React Query
export async function generateStaticParams() {
  // Return a catch-all placeholder that will be handled by client-side routing
  // The actual budget ID will be provided by the URL
  return [{ id: '___dynamic___' }]
}

// Generate metadata for the page
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return {
    title: 'Budget Details',
    description: 'View budget details',
  }
}

export default function BudgetDetailPage() {
  return <BudgetDetailPageClient />
}
