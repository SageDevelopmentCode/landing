import { test, expect } from '@playwright/test'
import { assertNoPageErrors, trackPageErrors } from './helpers/page'
import { E2E_APPLICATION_IDS } from './helpers/constants'

/**
 * Critical enrollment flows — apply, parent tuition/billing, admin applications.
 * Tagged tests run on role-specific Playwright projects (see playwright.config.ts).
 */

const CONTENT_TIMEOUT = 15_000

function expectAuthenticated(page: import('@playwright/test').Page) {
  expect(page.url()).not.toMatch(/\/login/)
}

// ─── Apply (parent with in-progress application) ───────────────────────────

test.describe('Apply flow', () => {
  test('apply dashboard shows in-progress application', async ({ page }) => {
    const errors = trackPageErrors(page)
    await page.goto('/apply/dashboard')
    expectAuthenticated(page)
    await expect(page).toHaveURL(/\/apply\/dashboard/)
    await expect(page.getByText('E2E Apply Child', { exact: false })).toBeVisible({
      timeout: CONTENT_TIMEOUT,
    })
    assertNoPageErrors(errors)
  })

  test('can navigate to apply step 1', async ({ page }) => {
    const errors = trackPageErrors(page)
    const appId = E2E_APPLICATION_IDS.parentApply
    await page.goto(`/apply/step/1?appId=${appId}`)
    expectAuthenticated(page)
    await expect(page).toHaveURL(/\/apply\/step\/1/)
    await expect(page.getByText('Step 1 of 3')).toBeVisible({ timeout: CONTENT_TIMEOUT })
    assertNoPageErrors(errors)
  })

  test('apply step 1 shows child legal name field', async ({ page }) => {
    const errors = trackPageErrors(page)
    const appId = E2E_APPLICATION_IDS.parentApply
    await page.goto(`/apply/step/1?appId=${appId}`)
    expectAuthenticated(page)
    await expect(page.getByText(/Child.*Full Legal Name/i)).toBeVisible({
      timeout: CONTENT_TIMEOUT,
    })
    assertNoPageErrors(errors)
  })

  test('apply start page loads for authenticated parent', async ({ page }) => {
    const errors = trackPageErrors(page)
    await page.goto('/apply/start')
    expectAuthenticated(page)
    await expect(page).not.toHaveURL(/\/login/)
    await expect(page.locator('body')).not.toBeEmpty()
    assertNoPageErrors(errors)
  })
})

test.describe('Apply form saving', () => {
  // Both saving tests edit the same seeded application.
  test.describe.configure({ mode: 'serial' })

  const appId = E2E_APPLICATION_IDS.parentApply

  async function openStep1(page: import('@playwright/test').Page) {
    await page.goto(`/apply/step/1?appId=${appId}`)
    await page.getByRole('button', { name: 'School Year 2026-2027', exact: true }).click()
    await page.getByPlaceholder('Alex Smith').fill('E2E Apply Child')
    await page.getByPlaceholder('MM', { exact: true }).fill('01')
    await page.getByPlaceholder('DD', { exact: true }).fill('02')
    await page.getByPlaceholder('YYYY', { exact: true }).fill('2020')
    await page.getByRole('combobox').selectOption('1st Grade')
    await page.getByPlaceholder('Street Address').fill('1 Test St')
    await page.getByPlaceholder('City', { exact: true }).fill('Seoul')
    await page.getByPlaceholder('ST', { exact: true }).fill('KR')
    await page.getByPlaceholder('Zip', { exact: true }).fill('06234')
    await page.getByRole('button', { name: 'Yes', exact: true }).first().click()
    await page.getByRole('button', { name: 'No', exact: true }).last().click()
    return {
      age: page.getByPlaceholder('8', { exact: true }),
      submit: page.getByRole('button', { name: 'Save & Continue' }),
    }
  }

  test('a fractional age is rounded down, and an impossible one is explained', async ({ page }) => {
    const { age, submit } = await openStep1(page)

    await age.fill('')
    await age.pressSequentially('19')
    await submit.click()
    await expect(page.getByRole('alert').filter({ hasText: 'whole number from 1 to 18' })).toBeVisible()
    await expect(page).toHaveURL(/\/apply\/step\/1/)

    // Typed key by key: a dropped "." would make this 65.
    await age.fill('')
    await age.pressSequentially('6.5')
    await age.blur()
    await expect(age).toHaveValue('6')
    await submit.click()
    await expect(page).toHaveURL(/\/apply\/step\/2/, { timeout: CONTENT_TIMEOUT })

    await page.goto(`/apply/step/1?appId=${appId}`)
    await expect(age).toHaveValue('6')
  })

  test('a save that cannot get through keeps the form and can be retried', async ({ page }) => {
    let reports = 0
    // Answer the failure report here so test runs never alert staff.
    await page.route('**/api/apply/report-save-error', (route) => {
      reports += 1
      return route.fulfill({ status: 204 })
    })
    let blocked = true
    await page.route('**/apply/step/1**', (route) =>
      blocked && route.request().method() === 'POST' ? route.abort() : route.continue(),
    )

    const { age, submit } = await openStep1(page)
    await age.fill('7')
    await submit.click()

    await expect(page.getByRole('alert').filter({ hasText: "We couldn't save this" })).toBeVisible()
    await expect(page.getByPlaceholder('Street Address')).toHaveValue('1 Test St')
    await expect(age).toHaveValue('7')
    expect(reports).toBe(1)

    blocked = false
    await submit.click()
    await expect(page).toHaveURL(/\/apply\/step\/2/, { timeout: CONTENT_TIMEOUT })
  })

  test('step 2 keeps phone numbers from outside the US whole', async ({ page }) => {
    await page.goto(`/apply/step/2?appId=${appId}`)
    const phone = page.getByPlaceholder('(555) 000-0000').first()

    for (const [typed, shown] of [
      ['010-1234-5678', '01012345678'],
      ['+82 10 1234 5678', '+821012345678'],
      ['5125550100', '(512) 555-0100'],
    ]) {
      await phone.fill('')
      await phone.pressSequentially(typed)
      await expect(phone).toHaveValue(shown)
    }
  })
})

// ─── Parent tuition / enrollment (enrolled parent) ───────────────────────────

test('@parent-enrolled parent dashboard shows enrolled child', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/parent/dashboard')
  expectAuthenticated(page)
  await expect(page).toHaveURL(/\/parent\/dashboard/)
  await expect(page.getByText('E2E Test Child').first()).toBeVisible({
    timeout: CONTENT_TIMEOUT,
  })
  assertNoPageErrors(errors)
})

test('@parent-enrolled billing page loads for enrolled child', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/parent/billing')
  expectAuthenticated(page)
  await expect(page).toHaveURL(/\/parent\/billing/)
  await expect(page.getByText('E2E Test Child').first()).toBeVisible({
    timeout: CONTENT_TIMEOUT,
  })
  await expect(page.getByText(/Tuition|All caught up!/i).first()).toBeVisible({
    timeout: CONTENT_TIMEOUT,
  })
  assertNoPageErrors(errors)
})

test('@parent-enrolled children page lists enrolled student', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/parent/children')
  expectAuthenticated(page)
  await expect(page).toHaveURL(/\/parent\/children/)
  await expect(page.getByText('E2E Test Child').first()).toBeVisible({
    timeout: CONTENT_TIMEOUT,
  })
  assertNoPageErrors(errors)
})

// ─── Admin applications / enrollment pipeline ────────────────────────────────

test('@admin applications page loads with seeded data', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/admin/applications')
  await expect(page).toHaveURL(/\/admin\/applications/)
  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()
  await expect(page.getByText('E2E Apply Child').first()).toBeVisible({
    timeout: CONTENT_TIMEOUT,
  })
  await expect(page.getByText('E2E Test Child').first()).toBeVisible({
    timeout: CONTENT_TIMEOUT,
  })
  assertNoPageErrors(errors)
})

test('@admin can switch application views without errors', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/admin/applications')
  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()

  await page.getByRole('button', { name: 'Board', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Board', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Pipeline', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()

  await page.getByRole('button', { name: 'Table', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Table', exact: true })).toBeVisible()

  assertNoPageErrors(errors)
})
