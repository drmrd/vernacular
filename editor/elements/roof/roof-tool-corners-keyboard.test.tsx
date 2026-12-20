import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { elementKey, ROOF_KIND_ID, type Point, type Roof } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { wasKeystrokeClaimed } from '../../plan/keyboard-guard'
import {
  inMillimeters,
  liveRegionText,
  pressEscape,
  roofCorners,
} from './roof-tool-plan-test-support'
import { armRoofTool, cantedBayWalls, mountRoofTool } from './roof-tool-test-support'

// The outer faces of the bay of `cantedBayWalls`, whose walls are 200 mm thick.
const BAY_BACK_WEST: Point = { x: 2958.58, y: -100 }
const BAY_FRONT_WEST: Point = { x: 3958.58, y: -1100 }
const BAY_FRONT_EAST: Point = { x: 6041.42, y: -1100 }
const BAY_BACK_EAST: Point = { x: 7041.42, y: -100 }
const BAY_CORNERS: readonly Point[] = [BAY_BACK_WEST, BAY_FRONT_WEST, BAY_FRONT_EAST, BAY_BACK_EAST]
// Whole steps of the candidate that lie within the snap radius of the bay corners above.
const KEY_BAY_BACK_WEST: Point = { x: 3000, y: -100 }
const KEY_BAY_FRONT_WEST: Point = { x: 4000, y: -1100 }
const KEY_BAY_FRONT_EAST: Point = { x: 6000, y: -1100 }
const KEY_BAY_BACK_EAST: Point = { x: 7000, y: -100 }
const KEY_BAY_CORNERS: readonly Point[] = [
  KEY_BAY_BACK_WEST,
  KEY_BAY_FRONT_WEST,
  KEY_BAY_FRONT_EAST,
  KEY_BAY_BACK_EAST,
]
// Open ground east of the house, where nothing snaps.
const OPEN_FIRST: Point = { x: 10000, y: 1000 }
const OPEN_SECOND: Point = { x: 13000, y: 1000 }
const OPEN_THIRD: Point = { x: 11500, y: 3500 }
const ORIGIN: Point = { x: 0, y: 0 }
const CORNER_SET = 'Roof corner set'
const CORNER_SET_ON_FACE = 'Roof corner set on a wall face'
const CORNER_CLEARED = 'Roof corner cleared'
const CORNER_REMOVED = 'Roof corner removed'
const ROOF_PLACED = 'Roof placed'

async function mountInCorners() {
  const mounted = mountRoofTool({ walls: cantedBayWalls() })
  await armRoofTool()
  const group = screen.getByRole('radiogroup', { name: 'Shape' })
  await userEvent.click(within(group).getByRole('radio', { name: 'Corners' }))
  // The clicked radio keeps focus, and a focused radio owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

type Mounted = Awaited<ReturnType<typeof mountInCorners>>

/** Presses a key on the window and waits until the keystroke is settled; says if a tool claimed it. */
async function pressKey(key: string): Promise<{ readonly claimed: boolean }> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  await act(async () => {
    window.dispatchEvent(event)
    await new Promise((resolve) => setTimeout(resolve))
  })
  return { claimed: wasKeystrokeClaimed(event) }
}

async function press(key: string, times = 1): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
}

/** Arrow keys from where the candidate shows to the nearest step to `point`. */
async function moveCandidateTo({ candidate }: Mounted, point: Point): Promise<void> {
  const from = candidate() ?? ORIGIN
  const across = Math.round((point.x - from.x) / CANDIDATE_STEP_MM)
  const up = Math.round((point.y - from.y) / CANDIDATE_STEP_MM)
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

async function setCornerAt(mounted: Mounted, point: Point): Promise<void> {
  await moveCandidateTo(mounted, point)
  await press('Enter')
}

async function setCornersAt(mounted: Mounted, points: readonly Point[]): Promise<void> {
  for (const point of points) await setCornerAt(mounted, point)
}

function pressAll({ pressAt }: Mounted, points: readonly Point[]): void {
  for (const point of points) pressAt(point)
}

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

    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, { x: OPEN_FIRST.x + 200, y: OPEN_FIRST.y }]),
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

    await setCornersAt(mounted, [...KEY_BAY_CORNERS, KEY_BAY_BACK_WEST])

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
