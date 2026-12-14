import type { Page } from '@playwright/test'
import { canvasBox } from './support'

export interface MarqueeDrag {
  modifiers: readonly ('Shift' | 'Alt')[]
  from: { x: number; y: number }
  to: { x: number; y: number }
}

// Drags a marquee over the plan with the given modifiers held. The corners are canvas pixels.
export async function marquee(page: Page, { modifiers, from, to }: MarqueeDrag): Promise<void> {
  const box = await canvasBox(page)
  for (const modifier of modifiers) {
    await page.keyboard.down(modifier)
  }
  await page.mouse.move(box.x + from.x, box.y + from.y)
  await page.mouse.down()
  await page.mouse.move(box.x + to.x, box.y + to.y, { steps: 10 })
  await page.mouse.up()
  for (const modifier of [...modifiers].reverse()) {
    await page.keyboard.up(modifier)
  }
}
