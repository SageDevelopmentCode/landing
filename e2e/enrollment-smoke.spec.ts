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
    await expect(page.getByText('Step 1 of 5').first()).toBeVisible({ timeout: CONTENT_TIMEOUT })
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

/** Garden radio cards hide the native radio, so pick an answer the way a person does: by its card. */
function choose(scope: import('@playwright/test').Page | import('@playwright/test').Locator, name: string, nth: 'first' | 'last' = 'first') {
  const page = 'page' in scope ? scope.page() : scope
  return scope.locator('label').filter({ has: page.getByRole('radio', { name, exact: true }) })[nth]().click()
}

test.describe('Apply form saving', () => {
  // Both saving tests edit the same seeded application.
  test.describe.configure({ mode: 'serial' })

  const appId = E2E_APPLICATION_IDS.parentApply

  async function openStep1(page: import('@playwright/test').Page) {
    await page.goto(`/apply/step/1?appId=${appId}`)
    await choose(page, 'School Year 2026-2027')
    await page.getByPlaceholder('Alex Smith').fill('E2E Apply Child')
    await page.getByPlaceholder('MM', { exact: true }).fill('01')
    await page.getByPlaceholder('DD', { exact: true }).fill('02')
    await page.getByPlaceholder('YYYY', { exact: true }).fill('2020')
    await page.getByRole('combobox').selectOption('1st Grade')
    await page.getByPlaceholder('Street Address').fill('1 Test St')
    await page.getByPlaceholder('City', { exact: true }).fill('Seoul')
    await page.getByPlaceholder('ST', { exact: true }).fill('KR')
    await page.getByPlaceholder('Zip', { exact: true }).fill('06234')
    await choose(page, 'Yes')
    await choose(page, 'No', 'last')
    return {
      age: page.locator('#child-age'),
      submit: page.getByRole('button', { name: 'Save & Continue' }),
    }
  }

  test('age is worked out from the date of birth, and impossible dates are explained', async ({ page }) => {
    const { age, submit } = await openStep1(page)
    const year = page.getByPlaceholder('YYYY', { exact: true })
    const day = page.getByPlaceholder('DD', { exact: true })

    // Born 01/02/2020. School Year 2026-27 has already started, so the age counts from today.
    const today = new Date()
    const expected = today.getFullYear() - 2020 - (today.getMonth() === 0 && today.getDate() < 2 ? 1 : 0)
    await expect(age).toHaveText(String(expected))

    await day.fill('30')
    await page.getByPlaceholder('MM', { exact: true }).fill('02')
    await expect(page.locator('#dob-error')).toHaveText(/doesn't exist/)
    await expect(age).toHaveText('—')
    await expect(submit).toBeDisabled()

    await page.getByPlaceholder('MM', { exact: true }).fill('01')
    await day.fill('02')
    await year.fill(String(today.getFullYear() + 1))
    await expect(page.locator('#dob-error')).toHaveText(/in the future/)

    await year.fill('2020')
    await expect(page.locator('#dob-error')).toHaveCount(0)
    await submit.click()
    await expect(page).toHaveURL(/\/apply\/step\/2/, { timeout: CONTENT_TIMEOUT })

    await page.goto(`/apply/step/1?appId=${appId}`)
    await expect(page.locator('#child-age')).toHaveText(String(expected))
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

    const { submit } = await openStep1(page)
    await submit.click()

    await expect(page.getByRole('alert').filter({ hasText: "We couldn't save this" })).toBeVisible()
    await expect(page.getByPlaceholder('Street Address')).toHaveValue('1 Test St')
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

test.describe('Apply flow end to end', () => {
  for (const [device, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['phone', { width: 375, height: 812 }],
  ] as const) {
    test(`a family can fill in all five steps and submit (${device})`, async ({ page }) => {
      test.setTimeout(90_000)
      await page.setViewportSize(viewport)
      // Answer any failure report here so test runs never alert staff.
      await page.route('**/api/apply/report-save-error', (route) => route.fulfill({ status: 204 }))
      const errors = trackPageErrors(page)
      const child = `E2E Flow Child ${device} ${Date.now()}`
      const save = page.getByRole('button', { name: 'Save & Continue' })
      const group = (name: string) => page.getByRole('group', { name, exact: true })

      // Step 1
      await page.goto('/apply/step/1?new=1')
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /Step 1 of 5/)
      await choose(page, 'School Year 2026-2027')
      await page.getByLabel("Child's Full Legal Name").fill(child)
      await page.getByLabel('Birth month (MM)').fill('01')
      await page.getByLabel('Birth day (DD)').fill('02')
      await page.getByLabel('Birth year (YYYY)').fill('2020')
      await page.getByLabel('Grade Level', { exact: true }).selectOption('1st Grade')
      await page.getByLabel('Street Address', { exact: true }).fill('1 Test St')
      await page.getByLabel('City', { exact: true }).fill('Seoul')
      await page.getByLabel('State', { exact: true }).fill('KR')
      await page.getByLabel('Zip', { exact: true }).fill('06234')
      await choose(group('Is your child currently being educated at home?'), 'Yes')
      await choose(group('Has your child previously attended any learning communities, microschools, or schools?'), 'No')
      await save.click()

      // Step 2
      await expect(page).toHaveURL(/\/apply\/step\/2\?appId=/, { timeout: CONTENT_TIMEOUT })
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /Step 2 of 5/)
      const appId = new URL(page.url()).searchParams.get('appId')
      await page.getByLabel('Full Name', { exact: true }).fill('Jang Test')
      await choose(group('Relationship to Child'), 'Mother')
      await page.getByRole('textbox', { name: 'Email', exact: true }).fill('parent-apply@e2e.sagefield.test')
      await page.getByLabel('Cell Phone', { exact: true }).pressSequentially('010-1234-5678')
      await choose(group('Preferred Contact Method'), 'Email')
      await choose(group('Lives with child?'), 'Yes')
      await choose(group('Has legal custody?'), 'Yes')
      await choose(group('Are there any custody orders or restrictions affecting who may pick up or communicate about this child?'), 'No')

      // Back to step 1 keeps what was saved there.
      await page.getByRole('link', { name: 'Back' }).click()
      await expect(page).toHaveURL(new RegExp(`/apply/step/1\\?appId=${appId}`))
      await expect(page.getByLabel("Child's Full Legal Name")).toHaveValue(child)
      await expect(page.locator('#child-age')).not.toHaveText('—')
      await save.click()
      await expect(page).toHaveURL(/\/apply\/step\/2/, { timeout: CONTENT_TIMEOUT })
      await page.getByLabel('Full Name', { exact: true }).fill('Jang Test')
      await choose(group('Relationship to Child'), 'Mother')
      await page.getByLabel('Cell Phone', { exact: true }).fill('')
      await page.getByLabel('Cell Phone', { exact: true }).pressSequentially('010-1234-5678')
      await choose(group('Preferred Contact Method'), 'Email')
      await choose(group('Lives with child?'), 'Yes')
      await choose(group('Has legal custody?'), 'Yes')
      await choose(group('Are there any custody orders or restrictions affecting who may pick up or communicate about this child?'), 'No')
      await save.click()

      // Step 3
      await expect(page).toHaveURL(/\/apply\/step\/3/, { timeout: CONTENT_TIMEOUT })
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /Step 3 of 5/)
      await choose(group('Does your child have any allergies?'), 'Yes')
      await page.getByLabel('Allergies', { exact: true }).fill('Peanuts')
      await save.click()

      // Step 4
      await expect(page).toHaveURL(/\/apply\/step\/4/, { timeout: CONTENT_TIMEOUT })
      await page.getByLabel("How would you describe your child's learning style and personality?").fill('Hands-on')
      await save.click()

      // Step 5
      await expect(page).toHaveURL(/\/apply\/step\/5/, { timeout: CONTENT_TIMEOUT })
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /Step 5 of 5/)
      const submit = page.getByRole('button', { name: 'Submit Application' })
      await expect(submit).toBeDisabled()
      await page.getByRole('button', { name: /Click to sign/ }).click()
      await expect(page.getByText('Signed:', { exact: false })).toBeAttached()
      await submit.click()

      // Dashboard
      await expect(page).toHaveURL(/\/apply\/dashboard/, { timeout: 30_000 })
      const card = page.getByRole('listitem').filter({ hasText: child })
      await expect(card.getByText('✓ Submitted · In Review')).toBeVisible()
      await card.getByRole('button', { name: 'View / Edit' }).click()
      const sheet = page.getByRole('dialog')
      await expect(sheet.getByText('01/02/2020')).toBeVisible()
      await expect(sheet.getByText('1 Test St, Seoul, KR 06234')).toBeVisible()
      await expect(sheet.getByText('Yes: Peanuts')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)

      // No sideways scrolling on phones.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      assertNoPageErrors(errors)
    })
  }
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

  const viewSwitch = page.getByRole('radiogroup', { name: 'View' })
  await expect(viewSwitch.getByRole('radio', { name: 'Table', exact: true })).toBeChecked()

  await viewSwitch.getByRole('radio', { name: 'Board', exact: true }).click()
  await expect(viewSwitch.getByRole('radio', { name: 'Board', exact: true })).toBeChecked()
  await expect(page.getByRole('region', { name: 'Applications board' })).toBeVisible()

  await viewSwitch.getByRole('radio', { name: 'Pipeline', exact: true }).click()
  await expect(viewSwitch.getByRole('radio', { name: 'Pipeline', exact: true })).toBeChecked()
  await expect(
    page.getByRole('region', { name: 'Enrollment pipeline' }).or(
      page.getByText('No applications currently enrolling'),
    ),
  ).toBeVisible()

  await viewSwitch.getByRole('radio', { name: 'Table', exact: true }).click()
  await expect(viewSwitch.getByRole('radio', { name: 'Table', exact: true })).toBeChecked()
  await expect(page.getByRole('table', { name: 'Applications' })).toBeVisible()

  assertNoPageErrors(errors)
})
