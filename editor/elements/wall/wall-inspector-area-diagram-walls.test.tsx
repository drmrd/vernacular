import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { finishRegionRef, type FaceSpan } from '../../../core'
import type { EditorSession } from '../../../session'
import { bandEdge, restoreDrawingBox, stubDrawingBox } from '../../plan/face-diagram-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { click } from '../room/room-inspector-areas-test-support'
import {
  drawnBox,
  keyOn,
  onlyPart,
  windowOn,
  withShape,
  type Side,
} from './wall-inspector-area-diagram-test-support'
import { newestRegion } from './wall-inspector-areas-test-support'

installFakeClock()
beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

/** A window on each wall of the room, each of its own width. */
const WINDOWS = [
  windowOn('south', 2057, 500),
  windowOn('east', 1500, 600),
  windowOn('north', 2057, 700),
  windowOn('west', 1500, 800),
]
const WIDTHS = new Map([
  ['South wall', 500],
  ['East wall', 600],
  ['North wall', 700],
  ['West wall', 800],
])

const shownWidth = (): number => drawnBox('openings').right - drawnBox('openings').left

/** The widths of the windows in the order of the checklist, from the south wall on. */
function widthsFromTheSouth(): number[] {
  const names = screen
    .getAllByRole<HTMLInputElement>('checkbox')
    .map((box) => box.labels?.[0]?.textContent ?? '')
  const south = names.indexOf('South wall')
  return names.map((_, index) => WIDTHS.get(names[(south + index) % names.length]!)!)
}

const wallStep = (name: 'Next wall' | 'Previous wall') =>
  click(screen.getByRole('button', { name }))

const leaveOut = (wall: string) => click(screen.getByRole('checkbox', { name: wall }))

/** Expects the diagram to show the wall, and the status line under its buttons to name it. */
function expectShown(wall: string): void {
  expect(screen.getByText(wall, { selector: '[role="status"]' })).toBeInTheDocument()
  expect(shownWidth()).toBe(WIDTHS.get(wall))
}

describe('a band on all walls', () => {
  it('steps through the faces of the room, with working heights on each', async () => {
    const { session } = await withShape('Wainscot', 'left', WINDOWS)
    const walls = widthsFromTheSouth()
    const shown = [shownWidth()]

    for (let step = 1; step <= walls.length; step += 1) {
      await wallStep('Next wall')
      shown.push(shownWidth())
      await keyOn(bandEdge('top'), '{ArrowUp}')
    }

    expect(shown).toEqual([...walls, walls[0]])
    expect(onlyPart(session)).toMatchObject({
      run: { kind: 'all' },
      top: { from: 'bottom', mm: 940 },
    })
  })

  it('steps back with "Previous wall"', async () => {
    await withShape('Wainscot', 'left', WINDOWS)
    const walls = widthsFromTheSouth()

    await wallStep('Previous wall')

    expect(shownWidth()).toBe(walls.at(-1))
  })

  it('names the wall that it shows in a status line', async () => {
    await withShape('Wainscot', 'left', WINDOWS)

    expectShown('South wall')
    await wallStep('Next wall')
    expectShown('East wall')
  })

  it('passes over a wall that is left out', async () => {
    await withShape('Wainscot', 'left', WINDOWS)
    await leaveOut('East wall')

    await wallStep('Next wall')
    expectShown('North wall')
    await wallStep('Previous wall')
    expectShown('South wall')
  })

  it('opens on another wall of the room that is clicked', async () => {
    const { session, selectWall } = await withShape('Wainscot', 'left', WINDOWS)
    expectShown('South wall')

    selectWall('east', finishRegionRef(newestRegion(session)))

    expectShown('East wall')
  })
})

/** The other walls of the room, whole. Each has the room on its left. */
const [EAST, NORTH, WEST] = ['east', 'north', 'west'].map((wallId) => ({
  wallId,
  side: 'left' as const,
}))

const byWall = (first: { wallId: string }, second: { wallId: string }): number =>
  first.wallId.localeCompare(second.wallId)

/** The stretches of the only part, which has to be a band on listed walls, in the order of their ids. */
function listedSpans(session: EditorSession): FaceSpan[] {
  const part = onlyPart(session)
  if (part.kind !== 'band' || part.run.kind !== 'faces') {
    throw new Error('expected a band on listed walls')
  }
  return [...part.run.spans].sort(byWall)
}

describe('the left edge of a band on all walls, moved in the diagram', () => {
  it.each<[Side, object]>([
    ['left', { to: { from: 'end', mm: 100 } }],
    ['right', { from: { from: 'start', mm: 100 } }],
  ])(
    'names every wall, and moves one end on the %s side of the wall shown',
    async (side, moved) => {
      const { session } = await withShape('Wainscot', side)

      await keyOn(bandEdge('left'), '{Shift>}{ArrowRight}{/Shift}')

      const shown = { wallId: 'south', side, ...moved }
      expect(listedSpans(session)).toEqual([EAST, NORTH, shown, WEST])
    },
  )

  it('does not name a wall that was left out', async () => {
    const { session } = await withShape('Wainscot')
    await leaveOut('East wall')

    await keyOn(bandEdge('left'), '{Shift>}{ArrowRight}{/Shift}')

    const moved = { wallId: 'south', side: 'left', to: { from: 'end', mm: 100 } }
    expect(listedSpans(session)).toEqual([NORTH, moved, WEST])
  })
})
