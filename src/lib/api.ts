// API Client for communicating with the backend
const API_BASE_URL = 'http://127.0.0.1:3001/api'

let apiPort: number | null = null
let currentOrgId: number | null = null

// Initialize API port from Electron
export async function initApi(): Promise<void> {
  if (window.electronAPI) {
    apiPort = await window.electronAPI.getApiPort()
  }
}

export function setCurrentOrganization(orgId: number | null): void {
  currentOrgId = orgId
}

function getBaseUrl(): string {
  if (apiPort) {
    return `http://127.0.0.1:${apiPort}/api`
  }
  return API_BASE_URL
}

let sessionId: string | null = null

export function setSession(id: string): void {
  sessionId = id
}

export function clearSession(): void {
  sessionId = null
}

export function getSessionId(): string | null {
  return sessionId
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  body?: any
  headers?: Record<string, string>
}

async function request<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
  const url = `${getBaseUrl()}${endpoint}`

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }

  if (sessionId) {
    headers['X-Session-Id'] = sessionId
  }

  // Add organization ID to header if available
  if (currentOrgId) {
    headers['X-Organization-Id'] = String(currentOrgId)
  }

  // Debug logging to see what headers are being sent
  console.log('API Request:', {
    endpoint,
    method: options.method || 'GET',
    hasSessionId: !!sessionId,
    hasOrgId: !!currentOrgId,
    sessionId: sessionId ? sessionId.substring(0, 8) + '...' : null,
    orgId: currentOrgId,
  })

  const config: RequestInit = {
    method: options.method || 'GET',
    headers,
  }

  if (options.body) {
    config.body = JSON.stringify(options.body)
  }

  const response = await fetch(url, config)

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: { message: 'An error occurred', code: 'UNKNOWN_ERROR' },
    }))
    throw error.error || error
  }

  return response.json()
}

// Auth API
export const authApi = {
  async login(email: string, password: string) {
    const data = await request<{ session_id: string; user: any; organizations: any[] }>(
      '/auth/login',
      { method: 'POST', body: { email, password } }
    )
    setSession(data.session_id)
    return data
  },

  async register(email: string, password: string, full_name: string) {
    return request('/auth/register', {
      method: 'POST',
      body: { email, password, full_name },
    })
  },

  async logout() {
    try {
      await request('/auth/logout', { method: 'POST' })
    } finally {
      clearSession()
    }
  },

  async getMe() {
    return request('/auth/me')
  },

  async switchOrganization(organizationId: number) {
    return request('/auth/switch-organization', {
      method: 'POST',
      body: { organization_id: organizationId },
    })
  },
}

// Organizations API
export const organizationsApi = {
  async getAll() {
    return request('/organizations')
  },

  async getById(id: number) {
    return request(`/organizations/${id}`)
  },

  async create(data: any) {
    return request('/organizations', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/organizations/${id}`, { method: 'PUT', body: data })
  },

  async getUsers(id: number, includePending = false) {
    return request(`/organizations/${id}/users?include_pending=${includePending}`)
  },

  async addUser(id: number, userId: number, role: string) {
    return request(`/organizations/${id}/users`, {
      method: 'POST',
      body: { user_id: userId, role },
    })
  },

  async removeUser(id: number, userId: number) {
    return request(`/organizations/${id}/users/${userId}`, { method: 'DELETE' })
  },

  async respondJoinRequest(id: number, requestUserId: number, action: string, role?: string) {
    return request(`/organizations/${id}/join-request/${requestUserId}/respond`, {
      method: 'POST',
      body: { action, role },
    })
  },
}

// COA API
export const coaApi = {
  async getAll(filters?: {
    account_type?: string
    is_active?: boolean
    search?: string
    include_hierarchy?: boolean
  }) {
    const params = new URLSearchParams()
    if (filters?.account_type) params.append('account_type', filters.account_type)
    if (filters?.is_active !== undefined) params.append('is_active', String(filters.is_active))
    if (filters?.search) params.append('search', filters.search)
    if (filters?.include_hierarchy) params.append('include_hierarchy', 'true')

    const query = params.toString()
    return request(`/coa${query ? `?${query}` : ''}`)
  },

  async getById(id: number) {
    return request(`/coa/${id}`)
  },

  async getBalance(id: number, asOfDate?: string) {
    const params = asOfDate ? `?as_of_date=${asOfDate}` : ''
    return request(`/coa/${id}/balance${params}`)
  },

  async create(data: any) {
    return request('/coa', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/coa/${id}`, { method: 'PUT', body: data })
  },

  async delete(id: number) {
    return request(`/coa/${id}`, { method: 'DELETE' })
  },

  async initializeDefault() {
    return request('/coa/initialize/default', { method: 'POST' })
  },
}

// Journals API
export const journalsApi = {
  async getAll(filters?: {
    status?: string
    journal_type?: string
    start_date?: string
    end_date?: string
    account_id?: number
    department_id?: number
    project_id?: number
    limit?: number
    offset?: number
  }) {
    const params = new URLSearchParams()
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined) params.append(key, String(value))
    })

    const query = params.toString()
    return request(`/journals${query ? `?${query}` : ''}`)
  },

  async getById(id: number) {
    return request(`/journals/${id}`)
  },

  async create(data: any) {
    return request('/journals', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/journals/${id}`, { method: 'PUT', body: data })
  },

  async post(id: number) {
    return request(`/journals/${id}/post`, { method: 'POST' })
  },

  async reverse(id: number, reason?: string) {
    return request(`/journals/${id}/reverse`, { method: 'POST', body: { reason } })
  },

  async delete(id: number) {
    return request(`/journals/${id}`, { method: 'DELETE' })
  },

  async getTrialBalance(filters?: {
    as_of_date?: string
    department_id?: number
    project_id?: number
  }) {
    const params = new URLSearchParams()
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined) params.append(key, String(value))
    })

    const query = params.toString()
    return request(`/journals/reports/trial-balance${query ? `?${query}` : ''}`)
  },
}

// Budgets API
export const budgetsApi = {
  async getAll(filters?: { fiscal_year?: number; status?: string }) {
    const params = new URLSearchParams()
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined) params.append(key, String(value))
    })

    const query = params.toString()
    return request(`/budgets${query ? `?${query}` : ''}`)
  },

  async getById(id: number) {
    return request(`/budgets/${id}`)
  },

  async getReport(id: number, asOfDate?: string) {
    const params = asOfDate ? `?as_of_date=${asOfDate}` : ''
    return request(`/budgets/${id}/report${params}`)
  },

  async create(data: any) {
    return request('/budgets', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/budgets/${id}`, { method: 'PUT', body: data })
  },

  async activate(id: number) {
    return request(`/budgets/${id}/activate`, { method: 'POST' })
  },

  async delete(id: number) {
    return request(`/budgets/${id}`, { method: 'DELETE' })
  },
}

// Contacts API
export const contactsApi = {
  async getAll(filters?: {
    contact_type?: string
    is_active?: boolean
    search?: string
  }) {
    const params = new URLSearchParams()
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined) params.append(key, String(value))
    })

    const query = params.toString()
    return request(`/contacts${query ? `?${query}` : ''}`)
  },

  async getById(id: number) {
    return request(`/contacts/${id}`)
  },

  async create(data: any) {
    return request('/contacts', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/contacts/${id}`, { method: 'PUT', body: data })
  },

  async delete(id: number) {
    return request(`/contacts/${id}`, { method: 'DELETE' })
  },
}

// AI API
export const aiApi = {
  async suggestJournal(description: string, amount?: number) {
    return request('/ai/suggest-journal', {
      method: 'POST',
      body: { description, amount },
    })
  },

  async detectDuplicates(entityType: string, data: any) {
    return request('/ai/detect-duplicates', {
      method: 'POST',
      body: { entity_type: entityType, data },
    })
  },

  async respondToSuggestion(id: number, action: 'accept' | 'reject' | 'dismiss', feedback?: string) {
    return request(`/ai/suggestions/${id}/respond`, {
      method: 'POST',
      body: { action, feedback },
    })
  },

  async getHistory() {
    return request('/ai/suggestions/history')
  },
}

// Reports API
export const reportsApi = {
  async getBalanceSheet(asOfDate?: string) {
    const params = asOfDate ? `?as_of_date=${asOfDate}` : ''
    return request(`/reports/balance-sheet${params}`)
  },

  async getIncomeStatement(startDate?: string, endDate?: string) {
    const params = new URLSearchParams()
    if (startDate) params.append('start_date', startDate)
    if (endDate) params.append('end_date', endDate)

    const query = params.toString()
    return request(`/reports/income-statement${query ? `?${query}` : ''}`)
  },

  async getCashFlow(startDate?: string, endDate?: string) {
    const params = new URLSearchParams()
    if (startDate) params.append('start_date', startDate)
    if (endDate) params.append('end_date', endDate)

    const query = params.toString()
    return request(`/reports/cash-flow${query ? `?${query}` : ''}`)
  },
}

// Audit API
export const auditApi = {
  async getAll(filters?: {
    user_id?: number
    entity_type?: string
    entity_id?: number
    action?: string
    start_date?: string
    end_date?: string
  }) {
    const params = new URLSearchParams()
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined) params.append(key, String(value))
    })

    const query = params.toString()
    return request(`/audit${query ? `?${query}` : ''}`)
  },
}

// Departments API
export const departmentsApi = {
  async getAll() {
    return request('/departments')
  },

  async getById(id: number) {
    return request(`/departments/${id}`)
  },

  async create(data: any) {
    return request('/departments', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/departments/${id}`, { method: 'PUT', body: data })
  },

  async delete(id: number) {
    return request(`/departments/${id}`, { method: 'DELETE' })
  },
}

// Projects API
export const projectsApi = {
  async getAll() {
    return request('/projects')
  },

  async getById(id: number) {
    return request(`/projects/${id}`)
  },

  async create(data: any) {
    return request('/projects', { method: 'POST', body: data })
  },

  async update(id: number, data: any) {
    return request(`/projects/${id}`, { method: 'PUT', body: data })
  },

  async delete(id: number) {
    return request(`/projects/${id}`, { method: 'DELETE' })
  },
}
