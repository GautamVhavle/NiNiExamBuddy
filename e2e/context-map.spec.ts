import { expect, test } from '@playwright/test'

/**
 * Dimaag map smoke tests via the dev-only kitchen-sink demos. The second meter
 * chip carries a full context snapshot plus cache numbers; the first one has
 * no snapshot and exercises the budget-plan fallback.
 */
test.describe('Dimaag context map', () => {
  test('opens the desktop treemap dialog, selects a layer and shows compaction/cache', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 960 })
    await page.goto('/dev/kitchen-sink')
    const chip = page.locator('[data-slot="context-meter-chip"]').nth(1)
    await chip.scrollIntoViewIfNeeded()
    await chip.click()

    const dialog = page.locator('[data-slot="context-map-dialog"]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Dimaag ka naksha' })).toBeVisible()

    // Snapshot treemap: multiple proportional layer tiles and a full legend.
    await expect(dialog.locator('[data-slot="context-treemap"]')).toBeVisible()
    expect(await dialog.locator('[data-slot="context-treemap-tile"]').count()).toBeGreaterThan(5)
    expect(await dialog.locator('[data-slot="context-map-legend-item"]').count()).toBe(11)

    // Selecting a legend layer swaps the detail card.
    const history = dialog.locator(
      '[data-slot="context-map-legend-item"][data-layer="history"]',
    )
    await history.click()
    await expect(history).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator('[data-slot="context-map-detail"]')).toContainText(
      'Chat history',
    )

    // Cache hit + compacted state from the demo snapshot.
    await expect(dialog.locator('[data-slot="context-map-cache"]')).toContainText(
      'Provider cache',
    )
    await expect(dialog.locator('[data-slot="context-map-cache"]')).toContainText('53%')
    await expect(dialog.locator('[data-slot="context-map-compaction"]')).toHaveAttribute(
      'data-state',
      'compacted',
    )

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    // Chip without a snapshot falls back to the tier budget plan.
    const planChip = page.locator('[data-slot="context-meter-chip"]').first()
    await planChip.scrollIntoViewIfNeeded()
    await planChip.click()
    const planDialog = page.locator('[data-slot="context-map-dialog"]')
    await expect(planDialog).toBeVisible()
    await expect(planDialog.locator('[data-slot="context-map-visual"]')).toContainText(
      'Budget ka naksha',
    )
    await expect(planDialog.locator('[data-slot="context-treemap-tile"]').first()).toBeVisible()
  })

  test('phone drawer fits 390 px with no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/dev/kitchen-sink')
    const chip = page.locator('[data-slot="context-meter-chip"]').nth(1)
    await chip.scrollIntoViewIfNeeded()
    await chip.click()

    const drawer = page.locator('[data-slot="context-map-drawer"]')
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('[data-slot="context-treemap"]')).toBeVisible()
    expect(await drawer.locator('[data-slot="context-map-legend-item"]').count()).toBe(11)
    // Every legend control keeps the 44 px touch-target floor.
    const minHeight = await drawer
      .locator('[data-slot="context-map-legend-item"]')
      .evaluateAll((nodes) =>
        Math.min(...nodes.map((node) => node.getBoundingClientRect().height)),
      )
    expect(minHeight).toBeGreaterThanOrEqual(44)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  })
})
