import { within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { decodeDocument, encodeDocument, type Point } from '../../../core'
import {
  choosePreset,
  chooseType,
  mountArmed,
  presetField,
  restoreDefaultChoice,
  typeField,
} from './bay-tool-test-support'

const ON_SOUTH_WALL: Point = { x: 4000, y: -100 }

function optionLabels(field: HTMLElement): string[] {
  return within(field)
    .getAllByRole('option')
    .map((option) => option.textContent ?? '')
}

// The choice lasts for the page session, so a test that changes it puts it back for the next.
afterEach(async () => {
  await restoreDefaultChoice()
})

describe('the options of the Bay window tool for a bow', () => {
  it('offer the bow window among the forms', async () => {
    await mountArmed()

    expect(optionLabels(typeField())).toContain('Bow window')
  })

  it('offer the presets of 4, 5, and 6 lights, starting at 5 lights, which has the size of the type', async () => {
    await mountArmed()

    await chooseType('Bow window')

    expect(optionLabels(presetField())).toEqual(['4 lights', '5 lights', '6 lights'])
    expect(presetField()).toHaveDisplayValue('5 lights')
  })

  it('place the bow of the defaults of its type when a press follows the choice of the form', async () => {
    const { pressAt, bays } = await mountArmed()
    await chooseType('Bow window')

    pressAt(ON_SOUTH_WALL)

    expect(bays()[0]).toMatchObject({
      type: 'bow-window',
      segments: 5,
      width: 2400,
      depth: 450,
    })
  })

  it('shape the next bay: a press places a bow of the chosen lights, with their size and the window of the bow', async () => {
    const { pressAt, bays } = await mountArmed()
    await chooseType('Bow window')
    await choosePreset('6 lights')

    pressAt(ON_SOUTH_WALL)

    const placed = bays()[0]!
    expect(placed).toMatchObject({
      type: 'bow-window',
      segments: 6,
      width: 2800,
      depth: 650,
      glazing: { type: 'casement-window', height: 1350, sillHeight: 750, jamb: 150 },
    })
    expect('sideAngle' in placed).toBe(false)
    expect(placed.facets).toEqual(
      Array.from({ length: 6 }, () => ({
        window: { type: 'casement-window', height: 1350, sillHeight: 750 },
      })),
    )
  })

  it('show a ghost with a corner at each end of every facet of the chosen count', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    await chooseType('Bow window')
    await choosePreset('6 lights')

    moveTo(ON_SOUTH_WALL)

    expect(ghostCorners()).toHaveLength(7)
  })

  it('read back the same after a save and a reload', async () => {
    const { pressAt, session } = await mountArmed()
    await chooseType('Bow window')
    await choosePreset('5 lights')
    pressAt(ON_SOUTH_WALL)
    const project = session.getProject()

    const reloaded = decodeDocument(encodeDocument(project, undefined).bytes)

    if (!reloaded.ok)
      throw new Error(`The saved plan did not load: ${JSON.stringify(reloaded.failure)}`)
    const [placed] = reloaded.value.project.floors.flatMap((floor) => floor.bays ?? [])
    expect(placed).toMatchObject({ type: 'bow-window', segments: 5 })
    expect(placed?.facets).toHaveLength(5)
    expect(reloaded.value.project.floors).toEqual(project.floors)
  })
})
