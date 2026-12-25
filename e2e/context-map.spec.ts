import { expect, test } from '@playwright/test'

/**
 * Dimaag map smoke tests via the dev-only kitchen-sink demos.
 * `[data-demo=context-snapshot]` carries a full snapshot + cache numbers;
 * `context-empty` has no history/snapshot (fresh chat); `context-low` is a
 * legacy reply with usage but no snapshot.
 */
test.describe('Dimaag context map', () => {
  test('desktop dialog stays inside the viewport, scrolls and keeps only the compact map', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 560 })
    await page.goto('/dev/kitchen-sink')
    const chip = page.locator('[data-demo="context-snapshot"] [data-slot="context-meter-chip"]')
    await chip.scrollIntoViewIfNeeded()
    await chip.click()

    const dialog = page.locator('[data-slot="context-map-dialog"]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Dimaag ka naksha' })).toBeVisible()
    await expect(dialog.locator('[data-slot="context-treemap"]')).toBeVisible()
    expect(await dialog.locator('[data-slot="context-treemap-tile"]').count()).toBeGreaterThan(5)
    // Compact chip legend: all layers are reachable with 44 px targets.
    expect(await dialog.locator('[data-slot="context-map-legend-item"]').count()).toBe(11)
    // Simplified dialog: no separate management/how-to wall or output-reserve card.
    await expect(dialog.locator('[data-slot="context-map-management"]')).toHaveCount(0)
    await expect(dialog.locator('[data-slot="context-map-compaction"]')).toHaveCount(0)

    // Selecting a chip swaps the one compact detail card.
    const chat = dialog.locator(
      '[data-slot="context-map-legend-item"][data-layer="history"]',
    )
    await chat.click()
    await expect(chat).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator('[data-slot="context-map-detail"]')).toContainText(
      'Chat messages',
    )

    // Cache hit + compacted status stay available without extra cards.
    await expect(dialog.locator('[data-slot="context-map-cache"]')).toContainText('Cache 53%')
    await expect(dialog.locator('[data-slot="context-map-status"]')).toHaveAttribute(
      'data-state',
      'compacted',
    )

    // The dialog never clips below the viewport; the body scrolls to the end.
    const box = await dialog.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(560 + 1)
    const scroll = dialog.locator('[data-slot="context-map-scroll"]')
    const metrics = await scroll.evaluate((node) => ({
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight,
    }))
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight)
    await scroll.evaluate((node) => {
      node.scrollTop = node.scrollHeight
    })
    const scrolled = await scroll.evaluate((node) => node.scrollTop)
    expect(scrolled).toBeGreaterThan(0)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    // Fresh chat: friendly empty state, no fake history allocation treemap.
    const emptyChip = page.locator('[data-demo="context-empty"] [data-slot="context-meter-chip"]')
    await emptyChip.scrollIntoViewIfNeeded()
    await emptyChip.click()
    const emptyDialog = page.locator('[data-slot="context-map-dialog"]')
    await expect(emptyDialog).toBeVisible()
    await expect(emptyDialog.locator('[data-slot="context-map-empty"]')).toContainText(
      'Context abhi khaali hai',
    )
    await expect(emptyDialog.locator('[data-slot="context-treemap"]')).toHaveCount(0)
    await expect(emptyDialog.locator('[data-slot="context-map-legend-item"]')).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Legacy reply without snapshot: waiting note, still no fake treemap.
    const lowChip = page.locator('[data-demo="context-low"] [data-slot="context-meter-chip"]')
    await lowChip.scrollIntoViewIfNeeded()
    await lowChip.click()
    await expect(emptyDialog.locator('[data-slot="context-map-empty"]')).toContainText(
      'Naksha agle jawab par',
    )
    await expect(emptyDialog.locator('[data-slot="context-treemap"]')).toHaveCount(0)
  })

  test('phone drawer fits 320 px, stays inside the viewport and scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 560 })
    await page.goto('/dev/kitchen-sink')
    const chip = page.locator('[data-demo="context-snapshot"] [data-slot="context-meter-chip"]')
    await chip.scrollIntoViewIfNeeded()
    await chip.click()

    const drawer = page.locator('[data-slot="context-map-drawer"]')
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('[data-slot="context-treemap"]')).toBeVisible()
    expect(await drawer.locator('[data-slot="context-map-legend-item"]').count()).toBe(11)

    // Every legend chip and the close control keep a 44 px touch target.
    const minHeight = await drawer
      .locator('[data-slot="context-map-legend-item"]')
      .evaluateAll((nodes) =>
        Math.min(...nodes.map((node) => node.getBoundingClientRect().height)),
      )
    expect(minHeight).toBeGreaterThanOrEqual(44)
    const closeHeight = await drawer
      .getByRole('button', { name: 'Band kar' })
      .evaluate((node) => node.getBoundingClientRect().height)
    expect(closeHeight).toBeGreaterThanOrEqual(44)

    const box = await drawer.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(560 + 1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)

    // Scrollable body reaches the last layer detail.
    const scroll = drawer.locator('[data-slot="context-map-scroll"]')
    const metrics = await scroll.evaluate((node) => ({
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight,
    }))
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight)
    await scroll.evaluate((node) => {
      node.scrollTop = node.scrollHeight
    })
    await expect(drawer.locator('[data-slot="context-map-detail"]')).toBeVisible()
    expect(await scroll.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  })
})
