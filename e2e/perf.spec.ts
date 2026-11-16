import { expect, test } from '@playwright/test'
import { completeOnboarding, goToNav } from './helpers'

test.describe('perf measurements', () => {
  test('ledger search typing + scroll longtasks', async ({ page }) => {
    await completeOnboarding(page, { budget: '2500', accountName: 'Checking' })

    await goToNav(page, 'Ledger')
    await expect(page.getByRole('heading', { name: 'Ledger' })).toBeVisible()

    await page.evaluate(() => {
      const w = window as unknown as {
        __urlChanges: number
        __longtasks: number
      }
      w.__urlChanges = 0
      w.__longtasks = 0
      let lastUrl = location.href
      setInterval(() => {
        if (location.href !== lastUrl) {
          lastUrl = location.href
          w.__urlChanges += 1
        }
      }, 50)
      try {
        new PerformanceObserver((list) => {
          w.__longtasks += list.getEntries().length
        }).observe({ entryTypes: ['longtask'] })
      } catch {
        // longtask unsupported
      }
    })

    const search = page.getByRole('textbox', { name: 'Search ledger' })
    await expect(search).toBeVisible()

    const start = Date.now()
    await search.click()
    await search.pressSequentially('coffee run', { delay: 30 })
    await page.waitForTimeout(900)
    const typingWallMs = Date.now() - start
    const duringTyping = await page.evaluate(
      () => (window as unknown as { __urlChanges: number }).__urlChanges,
    )

    await search.evaluate((el) => (el as HTMLElement).blur())
    await page.waitForTimeout(400)
    const afterBlur = await page.evaluate(
      () => (window as unknown as { __urlChanges: number }).__urlChanges,
    )

    await page.locator('table').evaluate((el) => el.scrollIntoView())
    for (let i = 0; i < 10; i++) {
      await page.mouse.wheel(0, 300)
      await page.waitForTimeout(60)
    }
    await page.waitForTimeout(500)
    const longtasks = await page.evaluate(
      () => (window as unknown as { __longtasks: number }).__longtasks,
    )

    console.log(
      `[perf-e2e] typingWallMs=${typingWallMs} urlDuringTyping=${duringTyping} urlAfterBlur=${afterBlur} longtasksDuringScroll=${longtasks}`,
    )
    test.info().annotations.push({
      type: 'perf',
      description: `typingWallMs=${typingWallMs} urlDuringTyping=${duringTyping} urlAfterBlur=${afterBlur} longtasks=${longtasks}`,
    })

    expect(typingWallMs).toBeLessThan(15_000)
  })
})
