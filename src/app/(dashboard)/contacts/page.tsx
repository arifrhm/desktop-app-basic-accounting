'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { contactsApi } from '@/lib/api'
import { Plus, Loader2, Users, Mail, Phone, Building } from 'lucide-react'
import Link from 'next/link'
import { clsx } from 'clsx'

export default function ContactsPage() {
  const queryClient = useQueryClient()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<string>('')
  const [formData, setFormData] = useState({
    name: '',
    contact_type: 'customer',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    tax_id: '',
    notes: '',
  })

  const { data: contactsData, isLoading } = useQuery({
    queryKey: ['contacts', { search: searchTerm, contact_type: filterType }],
    queryFn: () =>
      contactsApi.getAll({
        search: searchTerm || undefined,
        contact_type: filterType || undefined,
      }),
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => contactsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] })
      setShowCreateModal(false)
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => contactsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] })
    },
  })

  const contacts = (contactsData as any)?.contacts || []

  function resetForm() {
    setFormData({
      name: '',
      contact_type: 'customer',
      email: '',
      phone: '',
      address: '',
      city: '',
      country: '',
      tax_id: '',
      notes: '',
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    createMutation.mutate(formData)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
          data-testid="new-contact-button"
        >
          <Plus className="h-4 w-4" />
          New Contact
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Search contacts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-4 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            <option value="">All Types</option>
            <option value="vendor">Vendors</option>
            <option value="customer">Customers</option>
            <option value="both">Both</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : contacts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No contacts yet</h3>
          <p className="text-gray-500 mb-4">Add vendors and customers</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
            data-testid="add-contact-button"
          >
            Add Contact
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contacts.map((contact: any) => (
            <ContactCard
              key={contact.id}
              contact={contact}
              onDelete={() => deleteMutation.mutate(contact.id)}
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

function ContactCard({
  contact,
  onDelete,
}: {
  contact: any
  onDelete: () => void
}) {
  const typeColors = {
    vendor: 'bg-blue-100 text-blue-700',
    customer: 'bg-green-100 text-green-700',
    both: 'bg-purple-100 text-purple-700',
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gray-100 rounded-lg">
            <Building className="h-5 w-5 text-gray-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{contact.name}</h3>
            <span
              className={`text-xs px-2 py-1 rounded-full ${typeColors[contact.contact_type as keyof typeof typeColors]}`}
            >
              {contact.contact_type}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2 text-sm text-gray-600 mb-4">
        {contact.email && (
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            <span>{contact.email}</span>
          </div>
        )}
        {contact.phone && (
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4" />
            <span>{contact.phone}</span>
          </div>
        )}
        {(contact.city || contact.country) && (
          <div className="text-gray-500">
            {[contact.city, contact.country].filter(Boolean).join(', ')}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <Link
          href={`/contacts/${contact.id}`}
          className="text-sm text-primary hover:underline"
        >
          View Details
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
          <h2 className="text-lg font-semibold">New Contact</h2>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 space-y-4" data-testid="contact-form">
          {error && (
            <div className="p-3 bg-red-50 text-red-800 text-sm rounded-md">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => onChange({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
              data-testid="contact-name-input"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Contact Type *
            </label>
            <select
              value={formData.contact_type}
              onChange={(e) => onChange({ ...formData, contact_type: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              data-testid="contact-type-select"
            >
              <option value="customer">Customer</option>
              <option value="vendor">Vendor</option>
              <option value="both">Both</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => onChange({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                data-testid="contact-email-input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => onChange({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                data-testid="contact-phone-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <textarea
              value={formData.address}
              onChange={(e) => onChange({ ...formData, address: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              data-testid="contact-address-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => onChange({ ...formData, city: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                data-testid="contact-city-input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
              <input
                type="text"
                value={formData.country}
                onChange={(e) => onChange({ ...formData, country: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                data-testid="contact-country-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tax ID</label>
            <input
              type="text"
              value={formData.tax_id}
              onChange={(e) => onChange({ ...formData, tax_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              data-testid="contact-tax-id-input"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
              disabled={loading}
              data-testid="contact-cancel-button"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50"
              data-testid="contact-submit-button"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Contact'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
