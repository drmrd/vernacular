import { describe, expect, it } from 'vitest'
import {
  BAY_BACK_WEST,
  CORNER_REMOVED,
  CORNER_SET,
  KEY_BAY_BACK_WEST,
  OPEN_FIRST,
  OPEN_SECOND,
  ROOF_PLACED,
  TOO_FEW_CORNERS,
  inOrder,
  mountInCorners,
  moveCandidateTo,
  press,
  pressAll,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { planNotice, UPPER_FLOOR_ID } from './roof-tool-test-support'

// Two corners on open ground south of the invented house, whose south face lies on y = -100.
const SOUTH_WEST = { x: -800, y: -2000 }
const SOUTH_EAST = { x: 1500, y: -2000 }
// 110 mm south of that face, 163 mm from the house corner at (-100, -100), so a press snaps to the
// side of the face. The corner lies 120 mm from the snapped point, which a second snap would take.
const PRESSED_BY_THE_FACE = { x: 20, y: -210 }
const ON_THE_FACE = { x: 20, y: -100 }
const HOUSE_CORNER = { x: -100, y: -100 }
// 90 mm from the first corner of the refused outline below, which it closes on.
const NEAR_THE_FIRST = { x: OPEN_FIRST.x + 90, y: OPEN_FIRST.y }
const NOISY_POINT = { x: -12.721, y: -3017.31 }

describe('Enter with the Roof tool in Corners after a corner pressed beside a wall face', () => {
  it('closes the outline on the corner pressed, not on a corner a second snap would take', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [SOUTH_WEST, SOUTH_EAST, PRESSED_BY_THE_FACE])

    await press('Enter')

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(mounted.roofs().map(roofCorners)).toEqual([
      inMillimeters([SOUTH_WEST, SOUTH_EAST, ON_THE_FACE]),
    ])
    expect(liveRegionText()).toBe(ROOF_PLACED)
  })

  it('shows the outline through the corners left to the corner pressed after Backspace', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [SOUTH_WEST, SOUTH_EAST, PRESSED_BY_THE_FACE])

    await press('Backspace')

    expect(liveRegionText()).toBe(CORNER_REMOVED)
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([SOUTH_WEST, SOUTH_EAST, ON_THE_FACE]),
    )
    expect(inOrder(mounted.outlineCorners() ?? [])).not.toContainEqual(HOUSE_CORNER)
  })
})

describe('Enter with the Roof tool in Corners after a press that closed a refused outline', () => {
  it('closes on the first corner again, and sets no corner where the press landed', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, NEAR_THE_FIRST])
    expect(planNotice()).toBe(TOO_FEW_CORNERS)

    await press('Enter')

    expect(planNotice()).toBe(TOO_FEW_CORNERS)
    expect(mounted.candidate()).toEqual(OPEN_FIRST)
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([OPEN_FIRST, OPEN_SECOND, OPEN_FIRST]),
    )
    expect(mounted.roofs()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
  })
})

describe('the sentence of an arrow key with the Roof tool in Corners after a press', () => {
  it.each([
    ['a point of open ground with a noisy decimal part', NOISY_POINT, 'Candidate at 87, -3017'],
    ['a corner of a wall face', BAY_BACK_WEST, 'Candidate at 3059, -100'],
  ])('gives whole millimeters after a press at %s', async (_description, point, sentence) => {
    const mounted = await mountInCorners()
    mounted.pressAt(point)

    await press('ArrowRight')

    expect(liveRegionText()).toBe(sentence)
  })
})

describe('Enter with the Roof tool in Corners at a step near a corner of a wall face', () => {
  it('moves the candidate to the corner it set, so the next arrow key steps from there', async () => {
    const mounted = await mountInCorners()
    await moveCandidateTo(mounted, KEY_BAY_BACK_WEST)

    await press('Enter')

    expect(mounted.candidate()).toEqual(inOrder([BAY_BACK_WEST])[0])
    await press('ArrowRight')
    expect(mounted.candidate()).toEqual({ x: 3059, y: -100 })
    expect(liveRegionText()).toBe('Candidate at 3059, -100')
  })
})

describe('Enter with the Roof tool in Corners on another floor than the last press', () => {
  it('snaps the candidate again, because the wall face of the press is not on this floor', async () => {
    const mounted = await mountInCorners({ upperFloor: true })
    mounted.pressAt(PRESSED_BY_THE_FACE)

    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    await press('Enter')

    expect(liveRegionText()).toBe(CORNER_SET)
  })
})
