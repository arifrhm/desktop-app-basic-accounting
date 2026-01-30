import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface User {
  id: number
  email: string
  full_name: string
  is_super_admin: boolean
}

interface Organization {
  id: number
  name: string
  currency: string
  role?: string
}

interface AuthState {
  user: User | null
  organizations: Organization[]
  currentOrganization: Organization | null
  sessionId: string | null
  _hasHydrated: boolean
  _isLoggingOut: boolean
  _setHasHydrated: () => void
  setAuth: (user: User, organizations: Organization[], currentOrganization: Organization | null, sessionId: string) => void
  setCurrentOrganization: (organization: Organization) => void
  logout: () => Promise<void>
  clearAuth: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      organizations: [],
      currentOrganization: null,
      sessionId: null,
      _hasHydrated: false,
      _isLoggingOut: false,
      _setHasHydrated: () => set({ _hasHydrated: true }),
      setAuth: (user, organizations, currentOrganization, sessionId) =>
        set({ user, organizations, currentOrganization, sessionId, _isLoggingOut: false }),
      setCurrentOrganization: (organization) => set({ currentOrganization: organization }),
      clearAuth: () => set({ user: null, organizations: [], currentOrganization: null, sessionId: null }),
      logout: async () => {
        // Set logout flag to prevent dashboard layout from interfering
        set({ _isLoggingOut: true })
        // Clear auth state
        set({ user: null, organizations: [], currentOrganization: null, sessionId: null })
        // Give zustand time to persist the changes
        await new Promise(resolve => setTimeout(resolve, 100))
        // Reset logout flag after navigation
        setTimeout(() => set({ _isLoggingOut: false }), 200)
      },
    }),
    {
      name: 'accounting-auth',
      onRehydrateStorage: () => (state) => {
        // Mark hydration as complete when zustand finishes loading from localStorage
        state?._setHasHydrated()
        console.log('Auth store hydrated', {
          hasUser: !!state?.user,
          hasSession: !!state?.sessionId,
          hasOrg: !!state?.currentOrganization,
        })
      },
    }
  )
)

interface JournalLine {
  account_id: number | null
  account_name?: string
  description?: string
  debit_amount: number
  credit_amount: number
  department_id?: number
  project_id?: number
  contact_id?: number
}

interface JournalFormState {
  transaction_date: string
  description: string
  reference_number: string
  journal_type: string
  lines: JournalLine[]
  setTransactionDate: (date: string) => void
  setDescription: (desc: string) => void
  setReferenceNumber: (ref: string) => void
  setJournalType: (type: string) => void
  addLine: () => void
  updateLine: (index: number, line: Partial<JournalLine>) => void
  removeLine: (index: number) => void
  resetForm: () => void
  setLines: (lines: JournalLine[]) => void
}

const initialLine: JournalLine = {
  account_id: null,
  description: '',
  debit_amount: 0,
  credit_amount: 0,
}

export const useJournalFormStore = create<JournalFormState>()((set) => ({
  transaction_date: new Date().toISOString().split('T')[0],
  description: '',
  reference_number: '',
  journal_type: 'general',
  lines: [{ ...initialLine }, { ...initialLine }],
  setTransactionDate: (date) => set({ transaction_date: date }),
  setDescription: (desc) => set({ description: desc }),
  setReferenceNumber: (ref) => set({ reference_number: ref }),
  setJournalType: (type) => set({ journal_type: type }),
  addLine: () =>
    set((state) => ({
      lines: [...state.lines, { ...initialLine }],
    })),
  updateLine: (index, line) =>
    set((state) => ({
      lines: state.lines.map((l, i) => (i === index ? { ...l, ...line } : l)),
    })),
  removeLine: (index) =>
    set((state) => ({
      lines: state.lines.filter((_, i) => i !== index),
    })),
  resetForm: () =>
    set({
      transaction_date: new Date().toISOString().split('T')[0],
      description: '',
      reference_number: '',
      journal_type: 'general',
      lines: [{ ...initialLine }, { ...initialLine }],
    }),
  setLines: (lines) => set({ lines }),
}))
