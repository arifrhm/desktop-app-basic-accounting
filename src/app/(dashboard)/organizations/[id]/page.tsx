import { OrganizationDetailPageClient } from './organization-detail-client'

// Generate static params for export
// For static export with dynamic routes, we generate a catch-all route
// The actual data fetching happens client-side via React Query
export async function generateStaticParams() {
  // Return a catch-all placeholder that will be handled by client-side routing
  // The actual organization ID will be provided by the URL
  return [{ id: '___dynamic___' }]
}

// Generate metadata for the page
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return {
    title: 'Organization Details',
    description: 'View organization details',
  }
}

export default function OrganizationDetailPage() {
  return <OrganizationDetailPageClient />
}
