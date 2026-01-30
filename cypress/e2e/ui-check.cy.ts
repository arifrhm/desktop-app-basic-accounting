describe('UI Rendering Check', () => {
  const userEmail = 'admin@accounting.app'
  const userPassword = 'admin123'

  // Test login page first - WITHOUT login
  it('should show login page', () => {
    cy.visit('/login')
    cy.screenshot('01-login-page')
    cy.get('input[type="email"]').should('exist')
    cy.get('input[type="password"]').should('exist')
    cy.get('button[type="submit"]').should('exist')
  })

  // Custom command to login - manual without session caching
  const login = () => {
    cy.visit('/login')
    // Focus and click to activate the input, then clear and type
    cy.get('input[type="email"]').focus().clear().type(userEmail)
    cy.get('input[type="password"]').focus().clear().type(userPassword)
    cy.get('button[type="submit"]').click()

    // Wait for redirect to dashboard
    cy.url().should('include', '/dashboard', { timeout: 10000 })

    // Wait for organization data to load and UI to render
    cy.wait(3000)
    cy.url().should('include', '/dashboard')
  }

  // Rest of tests need login
  describe('After Login', () => {
    beforeEach(() => {
      login()
    })

    // Test dashboard
    it('should show dashboard after login', () => {
      cy.visit('/dashboard')

    // Wait for content to load
    cy.wait(2000)

    cy.screenshot('02-dashboard-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Dashboard HTML:', html)
    })

    // Check for main content
    cy.contains('Dashboard').should('exist')
    // Quick Actions might not be visible if no data, just check dashboard header exists
  })

  // Test organizations page
  it('should show organizations page', () => {
    cy.visit('/organizations')

    // Wait for content to load
    cy.wait(2000)

    cy.screenshot('03-organizations-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Organizations HTML:', html)
    })

    cy.contains('Organizations').should('exist')
  })

  // Test budgets page
  it('should show budgets page', () => {
    cy.visit('/budgets')

    // Wait for content to load
    cy.wait(2000)

    cy.screenshot('04-budgets-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Budgets HTML:', html)
    })

    cy.contains('Budgets').should('exist')
  })

  // Test COA page
  it('should show chart of accounts page', () => {
    cy.visit('/coa')
    cy.screenshot('05-coa-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('COA HTML:', html)
    })

    cy.contains('Chart of Accounts').should('exist')
  })

  // Test journals page
  it('should show journals page', () => {
    cy.visit('/journals')
    cy.screenshot('06-journals-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Journals HTML:', html)
    })

    cy.contains('Journal Entries').should('exist')
  })

  // Test contacts page
  it('should show contacts page', () => {
    cy.visit('/contacts')
    cy.screenshot('07-contacts-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Contacts HTML:', html)
    })

    cy.contains('Contacts').should('exist')
  })

  // Test reports page
  it('should show reports page', () => {
    cy.visit('/reports')
    cy.screenshot('08-reports-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Reports HTML:', html)
    })

    cy.contains('Reports').should('exist')
  })

  // Test audit page
  it('should show audit page', () => {
    cy.visit('/audit')
    cy.screenshot('09-audit-page')

    cy.get('body').then(($body) => {
      const html = $body.html()
      cy.log('Audit HTML:', html)
    })

    cy.contains('Audit Trail').should('exist')
  })
  })
})
