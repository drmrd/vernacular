import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  colorFromHex,
  exteriorRegionRef,
  type PatternFinish,
  type ProjectCommand,
} from '../../core'
import { PatternPicker } from './pattern-picker'

const WALL = exteriorRegionRef('wall-1', 'left')

/** Flemish bond in the roman brick of 1889, in two colors of its own. */
const FLEMISH: PatternFinish = {
  kind: 'pattern',
  patternId: 'brick-flemish-bond',
  scale: 44.5,
  colors: [colorFromHex('#5b3327'), colorFromHex('#1f1d1b')],
  brick: { length: 304.8, width: 101.6, joint: 6.4 },
}

function renderPicker() {
  const dispatch = vi.fn()
  render(<PatternPicker surface={WALL} treatment={FLEMISH} dispatch={dispatch} />)
  return dispatch
}

afterEach(cleanup)

describe('PatternPicker over a brick bond', () => {
  it('keeps the brick, the course, and both colors when another bond is chosen', async () => {
    const dispatch = renderPicker()

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Common bond' }))

    const expected = assignSurfaceTreatment(WALL, { ...FLEMISH, patternId: 'brick-common-bond' })
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toStrictEqual(expected.params)
  })

  it('dispatches nothing when the bond that it shows is clicked', async () => {
    const dispatch = renderPicker()

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Flemish bond' }))

    expect(dispatch).not.toHaveBeenCalled()
  })
})
