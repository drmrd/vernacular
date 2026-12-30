import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { outdoorFaceDrawList, solidTreatment } from '../../../core'
import { DISTINCT_COLORS } from '../../paint/cladding-values-fixtures-test-support'
import {
  EAST_INSIDE,
  EAST_OUTSIDE,
  ROOF,
  TRIM,
  eastGableWall,
  partsOf,
  press,
  renderGables,
} from './roof-finish-section-gables-test-support'
import { appliesTo } from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const SOLID = solidTreatment(DISTINCT_COLORS[0]!.color, 'matte')
const overAWall = partsOf(ROOF, {
  gableWalls: [
    { ...eastGableWall(), outsideFallbacks: outdoorFaceDrawList('east-wall', 'right', 'f1') },
  ],
})

const buttonsIn = (name: string) =>
  within(screen.getByRole('group', { name })).getAllByRole('button')

describe('RoofFinishSection switches for gable walls and trim', () => {
  it('are named groups whose options say whether they are pressed', () => {
    renderGables({ active: EAST_OUTSIDE })

    for (const name of ['Applies to', 'Gable side']) {
      for (const button of buttonsIn(name)) {
        expect(button).toHaveAttribute('aria-pressed', expect.stringMatching(/^(true|false)$/))
      }
    }
  })

  it('are reached with the Tab key and pressed with Enter and Space', async () => {
    const user = userEvent.setup()
    const { store } = renderGables()
    const focused: (string | null | undefined)[] = []
    const tab = async (times: number) => {
      for (let count = 0; count < times; count += 1) {
        await user.tab()
        focused.push(document.activeElement?.textContent)
      }
    }

    await tab(4)
    await user.keyboard('{Enter}')
    expect(store.getActiveSurface()).toStrictEqual(EAST_OUTSIDE)
    await tab(4)
    await user.keyboard(' ')

    expect(store.getActiveSurface()).toStrictEqual(EAST_INSIDE)
    expect(focused).toEqual([
      'Whole roof',
      'Plane 1',
      'Plane 2',
      'East gable',
      'West gable',
      'Trim',
      'Outside',
      'Inside',
    ])
  })

  it.each([
    { label: 'Same as the wall below', option: 'East gable', surface: EAST_OUTSIDE },
    { label: 'Same as the story', option: 'East gable', surface: EAST_OUTSIDE },
    { label: 'No finish', option: 'East gable', surface: EAST_INSIDE },
    { label: 'No finish', option: 'Trim', surface: TRIM },
  ])(
    'give the focus to the "$option" option once "$label" is gone',
    async ({ label, option, surface }) => {
      const parts = label === 'Same as the wall below' ? overAWall : partsOf(ROOF)
      renderGables({ parts, active: surface, paint: [[surface, SOLID]] })

      await press(label)

      expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument()
      expect(within(appliesTo()).getByRole('button', { name: option, pressed: true })).toHaveFocus()
    },
  )
})
