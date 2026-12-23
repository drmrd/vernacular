import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { createBay, type Point } from '../../../core'
import {
  armBayTool,
  chooseType,
  choosePreset,
  houseOverABasement,
  mountArmed,
  mountBayTool,
  presetField,
  restoreDefaultChoice,
  typeField,
} from './bay-tool-test-support'

const ON_SOUTH_WALL: Point = { x: 4000, y: -100 }
const FIRST_FORM = 'Canted bay'
const FIRST_PRESET = '45 degrees'

function optionLabels(field: HTMLElement): string[] {
  return within(field)
    .getAllByRole('option')
    .map((option) => option.textContent ?? '')
}

// The choice lasts for the page session, so a test that changes it puts it back for the next.
afterEach(async () => {
  await restoreDefaultChoice()
})

describe('the options of the Bay window tool', () => {
  it('start with the canted bay at 45 degrees, and appear once the tool is armed', async () => {
    mountBayTool()
    expect(screen.queryByLabelText('Bay type')).toBeNull()

    await armBayTool()

    expect(typeField()).toHaveDisplayValue(FIRST_FORM)
    expect(presetField()).toHaveDisplayValue(FIRST_PRESET)
  })

  it('offer the canted and the box form', async () => {
    await mountArmed()

    expect(optionLabels(typeField())).toEqual(expect.arrayContaining(['Canted bay', 'Box bay']))
  })

  it('offer only the presets of the chosen form, starting with the first of them', async () => {
    await mountArmed()

    await chooseType('Box bay')

    expect(optionLabels(presetField())).toEqual(['On the ground', 'On brackets'])
    expect(presetField()).toHaveDisplayValue('On the ground')
  })

  it('shape the next bay: a press places the chosen form and preset', async () => {
    const { pressAt, bays } = await mountArmed({ project: houseOverABasement() })
    await chooseType('Box bay')
    await choosePreset('On brackets')

    pressAt(ON_SOUTH_WALL)

    const placed = bays()[0]!
    expect(placed).toEqual(
      createBay({
        id: placed.id,
        hostWallId: placed.hostWallId,
        position: placed.position,
        side: placed.side,
        type: 'box-bay',
        preset: 'on-brackets',
      }),
    )
  })

  it('change the ghost at once when the preset changes', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(ON_SOUTH_WALL)
    const before = ghostCorners()

    await choosePreset('30 degrees')

    expect(ghostCorners()).not.toEqual(before)
    expect(ghostCorners()).toEqual([
      { x: 2800, y: 0 },
      { x: 3579, y: -450 },
      { x: 4421, y: -450 },
      { x: 5200, y: 0 },
    ])
  })

  it('keep the last choice when the Select tool is chosen and the Bay window tool again', async () => {
    await mountArmed()
    await chooseType('Box bay')
    await choosePreset('On brackets')

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Bay window' }))

    expect(typeField()).toHaveDisplayValue('Box bay')
    expect(presetField()).toHaveDisplayValue('On brackets')
  })
})
