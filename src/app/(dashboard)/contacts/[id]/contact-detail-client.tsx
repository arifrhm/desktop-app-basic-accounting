'use client'

import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { contactsApi } from '@/lib/api'
import { Loader2, ArrowLeft, Users } from 'lucide-react'
import Link from 'next/link'

export function ContactDetailPageClient() {
  const params = useParams()
  const router = useRouter()
  const id = parseInt(params.id as string)

  const { data: contactData, isLoading, error } = useQuery({
    queryKey: ['contact', id],
    queryFn: () => contactsApi.getById(id),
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
        <p className="font-medium">Error loading contact</p>
        <p className="text-sm">{(error as Error).message}</p>
      </div>
    )
  }

  // The API returns the contact object directly, not wrapped in a contact property
  const contact = contactData as any

  if (!contact) {
    return (
      <div className="text-center py-12">
        <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Contact not found</h3>
        <Link href="/contacts" className="text-primary hover:underline">
          Back to Contacts
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/contacts"
          className="p-2 hover:bg-gray-100 rounded-md"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{contact.full_name}</h1>
          <p className="text-sm text-gray-500 capitalize">{contact.contact_type}</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="text-sm text-gray-600">Email</p>
            <p className="font-medium">{contact.email || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Phone</p>
            <p className="font-medium">{contact.phone || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Address</p>
            <p className="font-medium">{contact.address || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Status</p>
            <p className="font-medium capitalize">{contact.is_active ? 'Active' : 'Inactive'}</p>
          </div>
        </div>

        {contact.tax_id && (
          <div className="mt-4">
            <p className="text-sm text-gray-600">Tax ID</p>
            <p className="font-medium">{contact.tax_id}</p>
          </div>
        )}

        {contact.notes && (
          <div className="mt-4">
            <p className="text-sm text-gray-600">Notes</p>
            <p className="font-medium">{contact.notes}</p>
          </div>
        )}
      </div>
    </div>
  )
}
