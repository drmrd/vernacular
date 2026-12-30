import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setUnits } from '../../core'
import { mountPlanWith, placeSketch, sketchOf } from './calibration-test-support'
import { UnderlayMenuPanel } from './underlay-menu-panel'

afterEach(() => vi.restoreAllMocks())

/** The plan with a calibration armed from the underlay menu, and nothing entered yet. */
async function armFromThePanel() {
  const user = userEvent.setup()
  const plan = mountPlanWith('select', <UnderlayMenuPanel />)
  placeSketch(plan)
  await user.click(screen.getByRole('button', { name: /underlay/i }))
  await user.click(screen.getByRole('button', { name: /calibrate/i }))
  const input = screen.getByRole('textbox', { name: 'Known distance' })
  // A new image lies at the origin with 1 mm per pixel; these two clicks are 300 pixels apart.
  const measure = (): void => {
    plan.click({ x: 100, y: 100 })
    plan.click({ x: 400, y: 100 })
  }
  const scale = (): number => sketchOf(plan).placement.millimetersPerPixel
  return { user, plan, input, measure, scale }
}

describe('a calibration with a known distance from the underlay menu', () => {
  it.each([
    { entry: '150 m', sentence: 'Known distance must be a positive length up to 100 m' },
    { entry: 'abc', sentence: 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.' },
  ])('refuses $entry at the second click and stores no scale', async ({ entry, sentence }) => {
    const { user, plan, input, measure, scale } = await armFromThePanel()
    await user.type(input, entry)
    expect(screen.queryByText(sentence)).toBeNull()

    measure()

    expect(screen.getAllByText(sentence)).not.toHaveLength(0)
    expect(scale()).toBe(1)
    expect(plan.shell.tools!.tool).toBe('calibrate')
  })

  it('reads a bare number in the picked unit', async () => {
    const { user, input, measure, scale } = await armFromThePanel()
    // The unit comes first: a pick after the number would keep the 250 m and write 25000.
    await user.click(screen.getByRole('button', { name: 'cm' }))
    await user.type(input, '250')

    measure()

    expect(scale()).toBeCloseTo(2500 / 300)
  })

  it('reads the number as feet once the project has changed to imperial', async () => {
    const { user, plan, input, measure, scale } = await armFromThePanel()
    await user.type(input, '10')

    act(() => {
      plan.session.dispatch(setUnits('imperial'))
    })
    expect(screen.getByRole('button', { name: 'ft' })).toHaveAttribute('aria-pressed', 'true')
    measure()

    expect(scale()).toBeCloseTo(3048 / 300)
  })
})
