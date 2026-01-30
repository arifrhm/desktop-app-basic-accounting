'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactNode, useState, useEffect } from 'react'
import { useAuthStore } from '@/lib/store'
import { setSession as apiSetSession, setCurrentOrganization as apiSetCurrentOrganization } from '@/lib/api'

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
        // Retry once on 401 to give session time to be set
        retry: (failureCount, error) => {
          const err = error as any
          if (err?.message?.includes('401') || err?.code === 'AUTH_REQUIRED') {
            return failureCount < 1 // Retry once
          }
          return false
        },
      },
    },
  }))

  // Keep API client session in sync with zustand store
  // This ensures that whenever the auth state changes (including after persist hydration),
  // the API client is updated with the latest session and organization
  useEffect(() => {
    // Function to sync auth state to API client
    const syncSessionToApi = () => {
      const state = useAuthStore.getState()
      const { sessionId, currentOrganization } = state

      if (sessionId) {
        apiSetSession(sessionId)
      }
      if (currentOrganization) {
        const orgId = (currentOrganization as any).id || (currentOrganization as any).organization_id
        apiSetCurrentOrganization(orgId)
      }

      console.log('Providers: Session synced', {
        hasSession: !!sessionId,
        hasOrg: !!currentOrganization,
        orgId: currentOrganization ? (currentOrganization as any).id || (currentOrganization as any).organization_id : null
      })
    }

    // Subscribe to store changes so we always stay in sync
    const unsubscribe = useAuthStore.subscribe(
      (state, prevState) => {
        // Only update if sessionId or currentOrganization actually changed
        if (
          state.sessionId !== prevState.sessionId ||
          state.currentOrganization !== prevState.currentOrganization
        ) {
          syncSessionToApi()
        }
      }
    )

    // Also sync immediately on mount
    syncSessionToApi()

    return () => unsubscribe()
  }, [])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
