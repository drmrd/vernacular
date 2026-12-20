import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { elementKey, ROOF_KIND_ID, type Roof } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  BAY_BACK_EAST,
  BAY_BACK_WEST,
  BAY_CORNERS,
  BAY_FRONT_EAST,
  BAY_FRONT_WEST,
  CORNER_CLEARED,
  CORNER_REMOVED,
  CORNER_SET,
  CORNER_SET_ON_FACE,
  KEY_BAY_BACK_EAST,
  KEY_BAY_BACK_WEST,
  KEY_BAY_CORNERS,
  KEY_BAY_FRONT_WEST,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  ROOF_PLACED,
  mountInCorners,
  moveCandidateTo,
  press,
  pressAll,
  pressKey,
  setCornerAt,
  setCornersAt,
  type Mounted,
} from './roof-tool-corners-test-support'
import {
  inMillimeters,
  liveRegionText,
  pressEscape,
  roofCorners,
} from './roof-tool-plan-test-support'

function withoutIds(roof: Roof) {
  const { pitch, overhang, rakeOverhang, plateHeight, name } = roof
  const outline = roof.outline.map(({ start, kind }) => ({ start, kind }))
  return { name, outline, pitch, overhang, rakeOverhang, plateHeight }
}

function expectBayRoofOnly({ roofs, selection, outlineCorners }: Mounted): void {
  expect(roofs()).toHaveLength(1)
  const roof = roofs()[0]!
  expect(roofCorners(roof)).toEqual(inMillimeters(BAY_CORNERS))
  expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
  expect([...selection.getSelectedIds()]).toEqual([elementKey({ kind: ROOF_KIND_ID, id: roof.id })])
  expect(liveRegionText()).toBe(ROOF_PLACED)
  expect(screen.getByRole('radio', { name: 'Roof' })).toBeChecked()
  expect(outlineCorners()).toBeNull()
}

function toolIsChecked(name: 'Roof' | 'Select'): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

describe('Enter with the Roof tool in Corners', () => {
  it('sets a corner at the candidate and says so', async () => {
    const mounted = await mountInCorners()
    await moveCandidateTo(mounted, OPEN_FIRST)

    await press('Enter')

    expect(liveRegionText()).toBe(CORNER_SET)
    expect(mounted.roofs()).toEqual([])
  })

  it('says a corner set near a wall face sits on the face', async () => {
    const mounted = await mountInCorners()
    await moveCandidateTo(mounted, KEY_BAY_BACK_WEST)

    await press('Enter')

    expect(liveRegionText()).toBe(CORNER_SET_ON_FACE)
  })

  it('keeps adding corners, and the outline runs through them to the candidate', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])

    await press('ArrowUp', 2)
    await press('ArrowLeft', 3)

    const candidate = { x: OPEN_SECOND.x - 300, y: OPEN_SECOND.y + 200 }
    expect(mounted.candidate()).toEqual(candidate)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, OPEN_SECOND, candidate]),
    )
    expect(mounted.roofs()).toEqual([])
  })

  it('on the last corner again closes the outline and places a roof on three corners', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    await press('Enter')

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(mounted.roofs()).toHaveLength(1)
    expect(roofCorners(mounted.roofs()[0]!)).toEqual(
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    )
    expect(liveRegionText()).toBe(ROOF_PLACED)
  })

  it('on the first corner closes the outline and places a hip roof on the corners set', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, KEY_BAY_CORNERS)

    await setCornerAt(mounted, KEY_BAY_BACK_WEST)

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expectBayRoofOnly(mounted)
  })

  it('on the last corner again places the same roof as on the first corner', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, KEY_BAY_CORNERS)

    await press('Enter')

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expectBayRoofOnly(mounted)
  })

  it('starts a new outline after a roof is placed, with the tool still armed', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [...KEY_BAY_CORNERS, KEY_BAY_BACK_WEST])

    await setCornerAt(mounted, OPEN_FIRST)
    await press('ArrowRight', 2)

    // The arrow keys count in whole steps from the corner that closed the first outline.
    const first = { x: BAY_BACK_WEST.x + 7000, y: OPEN_FIRST.y }
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([first, { x: first.x + 200, y: first.y }]),
    )
    expect(mounted.roofs()).toHaveLength(1)
  })
})

describe('the arrow keys with the Roof tool in Corners', () => {
  it('show the outline so far through the corners, not a rectangle, as the candidate moves', async () => {
    const mounted = await mountInCorners()
    await setCornerAt(mounted, OPEN_FIRST)

    await press('ArrowRight', 5)
    await press('ArrowUp', 4)

    const candidate = { x: OPEN_FIRST.x + 500, y: OPEN_FIRST.y + 400 }
    expect(mounted.candidate()).toEqual(candidate)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, candidate]),
    )
  })
})

describe('keyboard and pointer corners in Corners', () => {
  it('give one outline when the pointer sets the first corners and the keyboard the rest', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [BAY_BACK_WEST, BAY_FRONT_WEST, BAY_FRONT_EAST])

    await setCornerAt(mounted, KEY_BAY_BACK_EAST)

    expect(mounted.roofs()).toEqual([])
    expect(liveRegionText()).toBe(CORNER_SET_ON_FACE)
    await press('Enter')
    expectBayRoofOnly(mounted)
  })

  it('give one outline when the keyboard sets the first corners and the pointer the rest', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [KEY_BAY_BACK_WEST, KEY_BAY_FRONT_WEST])

    pressAll(mounted, [BAY_FRONT_EAST, BAY_BACK_EAST, BAY_BACK_WEST])

    expectBayRoofOnly(mounted)
  })

  it('place the same roof as the same corners set by the pointer', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [...BAY_CORNERS, BAY_BACK_WEST])
    expect(mounted.roofs()).toHaveLength(1)
    const pointerRoof = mounted.roofs()[0]!
    act(() => mounted.session.undo())
    expect(mounted.roofs()).toHaveLength(0)

    await setCornersAt(mounted, [...BAY_CORNERS, BAY_BACK_WEST])

    expect(mounted.roofs()).toHaveLength(1)
    expect(withoutIds(mounted.roofs()[0]!)).toEqual(withoutIds(pointerRoof))
  })
})

describe('Backspace with the Roof tool in Corners', () => {
  it('removes the last corner, says so, and claims the key', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])

    const { claimed } = await pressKey('Backspace')

    expect(claimed).toBe(true)
    expect(liveRegionText()).toBe(CORNER_REMOVED)
    await press('ArrowRight')
    const candidate = { x: OPEN_SECOND.x + CANDIDATE_STEP_MM, y: OPEN_SECOND.y }
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, candidate]),
    )
  })

  it('is not claimed when no corner is set, so it reaches the shell', async () => {
    await mountInCorners()

    const { claimed } = await pressKey('Backspace')

    expect(claimed).toBe(false)
    expect(liveRegionText()).not.toBe(CORNER_REMOVED)
  })
})

describe('Escape with the Roof tool in Corners', () => {
  it('clears every corner, says so, claims the key, and keeps the tool', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    const { claimed } = await pressEscape()

    expect(claimed).toBe(true)
    expect(liveRegionText()).toBe(CORNER_CLEARED)
    expect(toolIsChecked('Roof')).toBe(true)
    expect(mounted.outlineCorners()).toBeNull()
    await press('ArrowRight')
    expect(mounted.outlineCorners()).toBeNull()
  })

  it('lets the next outline start fresh, and it places normally', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    await pressEscape()

    await setCornersAt(mounted, [...KEY_BAY_CORNERS, KEY_BAY_BACK_WEST])

    expectBayRoofOnly(mounted)
  })

  it('with no corner set is not claimed and returns to Select', async () => {
    await mountInCorners()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(false)
    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
  })
})

describe('keys typed in a text field with the Roof tool in Corners', () => {
  it('move no candidate and change no corner', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    const candidate = mounted.candidate()
    const spoken = liveRegionText()
    const outline = mounted.outlineCorners()
    render(<input aria-label="Scratch note" />)
    await userEvent.click(screen.getByRole('textbox', { name: 'Scratch note' }))

    await userEvent.keyboard('{ArrowRight}{ArrowUp}{Enter}{Backspace}{Escape}')

    expect(mounted.candidate()).toEqual(candidate)
    expect(liveRegionText()).toBe(spoken)
    expect(mounted.outlineCorners()).toEqual(outline)
    expect(mounted.roofs()).toEqual([])
  })
})
