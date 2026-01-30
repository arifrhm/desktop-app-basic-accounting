import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { authApi, setSession as apiSetSession, setCurrentOrganization as apiSetCurrentOrganization } from '@/lib/api'
import { useAuthStore } from '@/lib/store'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'

export function useAuth() {
  const { user, sessionId, setAuth, clearAuth, currentOrganization } = useAuthStore()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  useEffect(() => {
    // Restore session from store to API client
    if (sessionId) {
      apiSetSession(sessionId)
    }
    // Set current organization in API client
    if (currentOrganization) {
      apiSetCurrentOrganization((currentOrganization as any).id || (currentOrganization as any).organization_id)
    }
  }, [sessionId, currentOrganization])

  const loginMutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      authApi.login(email, password),
    onSuccess: (data) => {
      // Transform organization data to match frontend expectations
      const transformedOrgs = data.organizations?.map((org: any) => ({
        ...org,
        id: org.organization_id || org.id,
        name: org.organization_name || org.name,
      }))

      const transformedCurrentOrg = (data as any).current_organization ? {
        ...(data as any).current_organization,
        id: (data as any).current_organization.organization_id || (data as any).current_organization.id,
        name: (data as any).current_organization.organization_name || (data as any).current_organization.name,
      } : null

      setAuth(
        data.user,
        transformedOrgs || [],
        transformedCurrentOrg,
        data.session_id
      )
      queryClient.invalidateQueries({ queryKey: ['auth'] })
      navigate('/dashboard')
    },
  })

  const registerMutation = useMutation({
    mutationFn: ({ email, password, full_name }: { email: string; password: string; full_name: string }) =>
      authApi.register(email, password, full_name),
    onSuccess: () => {
      navigate('/login')
    },
  })

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: () => {
      clearAuth()
      queryClient.clear()
      navigate('/login')
    },
  })

  const switchOrganizationMutation = useMutation({
    mutationFn: (organizationId: number) => authApi.switchOrganization(organizationId),
    onSuccess: (data) => {
      useAuthStore.getState().setCurrentOrganization(data as any)
      queryClient.invalidateQueries({ queryKey: ['auth'] })
    },
  })

  return {
    user,
    sessionId,
    loading: false,
    login: loginMutation.mutate,
    register: registerMutation.mutate,
    logout: () => logoutMutation.mutate(),
    switchOrganization: (orgId: number) => switchOrganizationMutation.mutate(orgId),
    isAuthenticated: !!user,
  }
}

export function useCurrentOrganization() {
  const { currentOrganization, organizations } = useAuthStore()

  console.log('useCurrentOrganization - currentOrganization:', currentOrganization)
  console.log('useCurrentOrganization - organizations:', organizations)

  return {
    organization: currentOrganization,
    organizations,
    hasOrganization: !!currentOrganization,
  }
}
