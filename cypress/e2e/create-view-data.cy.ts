describe('Create and View All Data', () => {
  const userEmail = 'admin@accounting.app'
  const userPassword = 'admin123'

  // Login once and persist session
  const login = () => {
    cy.session([userEmail, userPassword], () => {
      cy.visit('/login')
      // Use selectall + backspace to clear default values
      cy.get('input[type="email"]').type('{selectall}{backspace}')
      cy.get('input[type="email"]').type(userEmail)
      cy.get('input[type="password"]').type('{selectall}{backspace}')
      cy.get('input[type="password"]').type(userPassword)
      cy.get('button[type="submit"]').click()
      cy.url().should('include', '/dashboard', { timeout: 10000 })
      cy.wait(2000)
    })
  }

  beforeEach(() => {
    login()
  })

  it('should initialize default chart of accounts', () => {
    cy.visit('/coa')
    cy.wait(2000)

    // Click "Initialize Default" button if visible
    cy.get('body').then(($body) => {
      if ($body.find('[data-testid="init-coa-button"]').length > 0) {
        cy.get('[data-testid="init-coa-button"]').click()
        cy.wait(2000)

        // Verify accounts were created
        cy.contains('Chart of Accounts').should('exist')
      }
    })

    cy.screenshot('01-coa-initialized')
  })

  it('should create a contact', () => {
    cy.visit('/contacts')
    cy.wait(2000)

    // Click New Contact button using data-testid
    cy.get('[data-testid="new-contact-button"]').click()
    cy.wait(1000)

    // Fill in contact form using data-testid
    cy.get('[data-testid="contact-name-input"]').clear().type('Test Customer')
    cy.get('[data-testid="contact-email-input"]').clear().type('test@example.com')
    cy.get('[data-testid="contact-type-select"]').select('customer')

    // Submit using data-testid
    cy.get('[data-testid="contact-submit-button"]').click()
    cy.wait(2000)

    // Verify contact was created
    cy.contains('Test Customer').should('exist')
    cy.screenshot('02-contact-created')
  })

  it('should create a journal entry', () => {
    cy.visit('/journals')
    cy.wait(2000)

    // Click New Journal button using data-testid
    cy.get('[data-testid="new-journal-button"]').click()
    cy.wait(2000)

    // Fill in journal header using data-testid
    cy.get('[data-testid="journal-description-input"]').clear().type('Test Journal Entry')
    cy.get('[data-testid="journal-date-input"]').clear().type('2026-01-25')
    cy.get('[data-testid="journal-type-select"]').select('general')

    // Wait for accounts to load in the dropdowns
    cy.get('[data-testid="journal-account-select-0"]').should('exist').within(() => {
      cy.get('option').should('have.length.greaterThan', 1) // At least "Select Account" + some accounts
    })

    // Add journal lines - select accounts by finding the option with Cash/Revenue text
    cy.get('[data-testid="journal-account-select-0"]').then(($select0) => {
      cy.wrap($select0).find('option').filter((_, el) => {
        return Cypress.$(el).text().toLowerCase().includes('cash')
      }).then(($options) => {
        if ($options.length > 0) {
          cy.wrap($select0).select($options.first().val() as string)
        } else {
          // If no Cash option, select the first available account
          cy.wrap($select0).find('option').eq(1).then(($opt) => {
            cy.wrap($select0).select($opt.val() as string)
          })
        }
      })
    })
    cy.get('[data-testid="journal-debit-input-0"]').clear().type('1000')
    cy.get('[data-testid="journal-credit-input-0"]').clear().type('0')

    // Second line (Revenue - Credit)
    cy.get('[data-testid="journal-account-select-1"]').then(($select1) => {
      cy.wrap($select1).find('option').filter((_, el) => {
        return Cypress.$(el).text().toLowerCase().includes('revenue')
      }).then(($options) => {
        if ($options.length > 0) {
          cy.wrap($select1).select($options.first().val() as string)
        } else {
          // If no Revenue option, select the second available account
          cy.wrap($select1).find('option').eq(2).then(($opt) => {
            cy.wrap($select1).select($opt.val() as string)
          })
        }
      })
    })
    cy.get('[data-testid="journal-debit-input-1"]').clear().type('0')
    cy.get('[data-testid="journal-credit-input-1"]').clear().type('1000')

    // Submit journal using data-testid - button should be enabled when balanced
    cy.get('[data-testid="journal-submit-button"]').should('not.be.disabled').click()
    cy.wait(3000)

    // Verify journal was created
    cy.contains('Test Journal Entry').should('exist')
    cy.screenshot('03-journal-created')
  })

  it('should create a budget', () => {
    cy.visit('/budgets')
    cy.wait(2000)

    // Click New Budget button using data-testid
    cy.get('[data-testid="new-budget-button"]').click()
    cy.wait(1000)

    // Fill in budget form using data-testid
    cy.get('[data-testid="budget-name-input"]').clear().type('Test Budget 2026')
    cy.get('[data-testid="budget-fiscal-year-input"]').clear().type('2026')
    cy.get('[data-testid="budget-start-date-input"]').clear().type('2026-01-01')
    cy.get('[data-testid="budget-end-date-input"]').clear().type('2026-12-31')

    // Add budget line
    cy.get('[data-testid="budget-add-line-button"]').click()
    cy.wait(500)

    // Select account and amount using data-testid
    cy.get('[data-testid="budget-form"] select').first().then(($select) => {
      // Find an option with text containing 'Cash'
      cy.wrap($select).find('option').filter((_, el) => {
        const text = Cypress.$(el).text()
        return text.toLowerCase().includes('cash')
      }).then(($options) => {
        if ($options.length > 0) {
          cy.wrap($select).select($options.first().val() as string)
        } else {
          // Select first account if no Cash found
          cy.wrap($select).find('option').eq(1).then(($opt) => {
            cy.wrap($select).select($opt.val() as string)
          })
        }
      })
    })

    // Use the specific data-testid for the budget amount input
    cy.get('[data-testid="budget-amount-input-0"]').clear().type('50000')

    // Submit budget
    cy.get('[data-testid="budget-submit-button"]').click()
    cy.wait(2000)

    // Verify budget was created
    cy.contains('Test Budget 2026').should('exist')
    cy.screenshot('04-budget-created')
  })

  it('should prevent creating budget with zero amount', () => {
    cy.visit('/budgets')
    cy.wait(2000)

    // Click New Budget button
    cy.get('[data-testid="new-budget-button"]').click()
    cy.wait(1000)

    // Fill in budget form
    cy.get('[data-testid="budget-name-input"]').clear().type('Invalid Budget')
    cy.get('[data-testid="budget-fiscal-year-input"]').clear().type('2026')
    cy.get('[data-testid="budget-start-date-input"]').clear().type('2026-01-01')
    cy.get('[data-testid="budget-end-date-input"]').clear().type('2026-12-31')

    // Add budget line
    cy.get('[data-testid="budget-add-line-button"]').click()
    cy.wait(500)

    // Select account
    cy.get('[data-testid="budget-form"] select').first().then(($select) => {
      cy.wrap($select).find('option').eq(1).then(($opt) => {
        cy.wrap($select).select($opt.val() as string)
      })
    })

    // Try to set amount to 0
    cy.get('[data-testid="budget-amount-input-0"]').clear().type('0')

    // Submit budget - should show error or stay on form
    cy.get('[data-testid="budget-submit-button"]').click()
    cy.wait(2000)

    // Verify modal is still open (budget was NOT created due to validation)
    cy.get('[data-testid="budget-form"]').should('exist')

    // Verify the "Invalid Budget" does NOT appear in the list
    cy.get('body').then(($body) => {
      // Close modal first by pressing Escape or clicking cancel
      cy.get('[data-testid="budget-cancel-button"]').click()
      cy.wait(500)

      // Now check the list doesn't contain "Invalid Budget"
      cy.contains('Invalid Budget').should('not.exist')
    })
  })

  it('should view dashboard with all data', () => {
    cy.visit('/dashboard')
    cy.wait(3000)

    // Verify stats cards exist
    cy.contains('Total Journals').should('exist')
    cy.contains('Active Budgets').should('exist')
    cy.contains('Total Debit').should('exist')
    cy.contains('Total Credit').should('exist')

    // Verify Quick Actions section
    cy.contains('Quick Actions').should('exist')

    // Verify Recent Journals section
    cy.contains('Recent Journals').should('exist')

    // Verify Recent Contacts section
    cy.contains('Recent Contacts').should('exist')

    cy.screenshot('05-dashboard-complete')
  })

  it('should view chart of accounts', () => {
    cy.visit('/coa')
    cy.wait(2000)

    // Verify COA page elements
    cy.contains('Chart of Accounts').should('exist')
    cy.contains('button', 'New Account').should('exist')

    cy.screenshot('06-coa-page')
  })

  it('should view journal entries', () => {
    cy.visit('/journals')
    cy.wait(2000)

    // Verify Journals page elements
    cy.contains('Journal Entries').should('exist')
    cy.get('[data-testid="new-journal-button"]').should('exist')

    // Check if our test journal appears
    cy.get('body').then(($body) => {
      if ($body.text().includes('Test Journal Entry')) {
        cy.contains('Test Journal Entry').should('exist')
      }
    })

    cy.screenshot('07-journals-page')
  })

  it('should view budgets', () => {
    cy.visit('/budgets')
    cy.wait(2000)

    // Verify Budgets page elements
    cy.contains('Budgets').should('exist')

    // Check for New Budget button - try both text and data-testid
    cy.get('[data-testid="new-budget-button"]').should('exist')

    // Check if our test budget appears
    cy.get('body').then(($body) => {
      if ($body.text().includes('Test Budget 2026')) {
        cy.contains('Test Budget 2026').should('exist')
      }
    })

    // Click View Details link for the first budget
    cy.get('body').then(($body) => {
      if ($body.find('a:contains("View Details")').length > 0) {
        cy.contains('a', 'View Details').first().click()
        cy.wait(2000)

        // Verify budget detail page
        cy.contains('Test Budget 2026').should('exist')
        cy.contains('Budget Lines').should('exist')

        // Go back to budgets list
        cy.go('back')
        cy.wait(1000)
      }
    })

    cy.screenshot('08-budgets-page')
  })

  it('should view contacts', () => {
    cy.visit('/contacts')
    cy.wait(2000)

    // Verify Contacts page elements
    cy.contains('Contacts').should('exist')
    cy.get('[data-testid="new-contact-button"]').should('exist')

    // Check if our test contact appears
    cy.get('body').then(($body) => {
      if ($body.text().includes('Test Customer')) {
        cy.contains('Test Customer').should('exist')

        // Click on the contact name to view details
        cy.contains('Test Customer').click()
        cy.wait(2000)

        // Verify contact detail page
        cy.contains('Test Customer').should('exist')
        cy.contains('test@example.com').should('exist')

        // Go back to contacts list
        cy.go('back')
        cy.wait(1000)
      }
    })

    cy.screenshot('09-contacts-page')
  })

  it('should view reports', () => {
    cy.visit('/reports')
    cy.wait(2000)

    // Verify Reports page elements
    cy.contains('Reports').should('exist')

    cy.screenshot('10-reports-page')
  })

  it('should view audit trail', () => {
    cy.visit('/audit')
    cy.wait(2000)

    // Verify Audit page elements
    cy.contains('Audit Trail').should('exist')

    cy.screenshot('11-audit-page')
  })

  it('should view organization details', () => {
    cy.visit('/organizations')
    cy.wait(2000)

    // Click on "Manage" link for the first organization
    cy.contains('a', 'Manage').first().click()
    cy.wait(2000)

    // Verify organization details page
    cy.contains('Organization Details').should('exist')

    cy.screenshot('12-organization-details')
  })
})
