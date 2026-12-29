import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import {
  addFinishRegion,
  assignSurfaceTreatment,
  colorFromHex,
  finishRegionRef,
  solidTreatment,
} from '../../../core'
import { roomNodeAt } from '../../../core/commands/testing/room-finish-fixtures'
import {
  bandEdge,
  drag,
  restoreDrawingBox,
  stubDrawingBox,
} from '../../plan/face-diagram-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { press, typeAndPause } from '../live-inspector-test-support'
import { click } from '../room/room-inspector-areas-test-support'
import {
  cornerAt,
  diagram,
  drawnBox,
  keyOn,
  onlyPart,
  onTheSouthWall,
  undo,
  windowOn,
  withShape,
  type Side,
} from './wall-inspector-area-diagram-test-support'
import { addShape, seededRegion } from './wall-inspector-areas-test-support'

installFakeClock()
beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

/** A window whose center is 800 mm from the west inner corner of the south wall. */
const westWindow = (side: Side) => windowOn('south', side === 'left' ? 857 : 3257, 600)

describe('the diagram of an area in the wall inspector', () => {
  it.each<[string, { role: 'slider' | 'button'; name: RegExp }, number]>([
    ['Wainscot', { role: 'slider', name: /edge/i }, 4],
    ['Diagonal', { role: 'button', name: /^Corner \d of 3,/ }, 3],
  ])('shows under the fields for a %s', async (shape, { role, name }, handles) => {
    await withShape(shape)

    const fields = screen.getByRole('textbox', { name: 'Name' })

    expect(fields.compareDocumentPosition(diagram()) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
    expect(within(diagram()).getAllByRole(role, { name })).toHaveLength(handles)
  })

  it('draws the openings of the wall and the other areas of the face', async () => {
    const { session } = await onTheSouthWall('left', [westWindow('left')])
    const room = roomNodeAt(session.getProject(), { x: 2000, y: 1500 })
    const stripe = {
      kind: 'band' as const,
      run: { kind: 'all' as const },
      bottom: { from: 'bottom' as const, mm: 1500 },
      top: { from: 'bottom' as const, mm: 1650 },
    }
    const target = { kind: 'room' as const, room }
    act(() => {
      session.dispatch(addFinishRegion({ id: 'rail', name: 'Rail', parts: [stripe], target }))
    })
    const paint = solidTreatment(colorFromHex('#9aa583'), 'satin')
    act(() => {
      session.dispatch(
        assignSurfaceTreatment(finishRegionRef(seededRegion(session, 'Rail')), paint),
      )
    })

    await addShape('Wainscot')

    expect(drawnBox('openings')).toEqual({ left: 2900, right: 3500, top: 300, bottom: 1500 })
    expect(drawnBox('others')).toEqual({ left: 0, right: 4000, top: 750, bottom: 900 })
  })
})

describe('a drag in the diagram', () => {
  it('moves the top of a wainscot in one step that one undo takes back', async () => {
    const { session } = await withShape('Wainscot')
    const before = onlyPart(session)

    drag(bandEdge('top'), { x: 2000, y: 900 }, { x: 2000, y: 1000 }, { x: 2000, y: 1200 })

    expect(onlyPart(session)).toEqual({ ...before, top: { from: 'bottom', mm: 1200 } })

    undo(session)

    expect(onlyPart(session)).toEqual(before)
  })

  it('moves a corner of a custom shape in one step that one undo takes back', async () => {
    const { session } = await withShape('Custom shape')
    const before = onlyPart(session)

    drag(
      cornerAt(1, 4, { x: 3400, y: 600 }),
      { x: 3400, y: 600 },
      { x: 3200, y: 500 },
      { x: 3000, y: 400 },
    )

    expect(onlyPart(session)).toMatchObject({
      corners: [
        { along: { from: 'start', mm: 1000 }, up: { from: 'bottom', mm: 400 } },
        {},
        {},
        {},
      ],
    })

    undo(session)

    expect(onlyPart(session)).toEqual(before)
  })
})

describe('a height typed in the table of corners', () => {
  it('is one step that one undo takes back', async () => {
    const { session } = await withShape('Custom shape')
    const before = onlyPart(session)

    await typeAndPause(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Corner 3, below the ceiling' }),
      '750',
    )
    await press('{Enter}')

    expect(onlyPart(session)).toMatchObject({
      corners: [{}, {}, { up: { from: 'top', mm: 750 } }, {}],
    })

    undo(session)

    expect(onlyPart(session)).toEqual(before)
  })
})

describe('the face as a person sees it who faces the wall', () => {
  it.each<Side>(['left', 'right'])(
    'has a window near the west end on the right, from the room on the %s side',
    async (side) => {
      await withShape('Wainscot', side, [westWindow(side)])

      expect(drawnBox('openings')).toMatchObject({ left: 2900, right: 3500 })
    },
  )

  it.each<Side>(['left', 'right'])(
    'has that window on the left from outdoors, with the room on the %s side',
    async (side) => {
      const outdoors = side === 'left' ? 'right' : 'left'
      await onTheSouthWall(side, [westWindow(side)], outdoors)

      await addShape('Base')

      expect(drawnBox('openings')).toMatchObject({ left: 614, right: 1214 })
    },
  )
})

describe('a corner moved in the diagram', () => {
  // Corners 1 and 3 are measured from the start and the bottom, and from the end and the top.
  it.each<[Side, number, [startMm: number, endMm: number]]>([
    ['left', 3400, [590, 610]],
    ['right', 600, [610, 590]],
  ])(
    'keeps the anchors it had on the %s side of a wall',
    async (side, firstX, [startMm, endMm]) => {
      const { session } = await withShape('Custom shape', side)

      await keyOn(cornerAt(1, 4, { x: firstX, y: 600 }), '{ArrowRight}')
      await keyOn(cornerAt(3, 4, { x: 4000 - firstX, y: 1800 }), '{ArrowRight}')
      await keyOn(cornerAt(3, 4, { x: 4010 - firstX, y: 1800 }), '{ArrowUp}')

      expect(onlyPart(session)).toMatchObject({
        corners: [
          { along: { from: 'start', mm: startMm }, up: { from: 'bottom', mm: 600 } },
          {},
          { along: { from: 'end', mm: endMm }, up: { from: 'top', mm: 590 } },
          {},
        ],
      })
    },
  )
})

describe('an edge of a band moved in the diagram', () => {
  it('keeps the top that a frieze measures from the ceiling', async () => {
    const { session } = await withShape('Frieze')

    await keyOn(bandEdge('bottom'), '{ArrowDown}')

    expect(onlyPart(session)).toMatchObject({
      bottom: { from: 'top', mm: 460 },
      top: { from: 'top', mm: 0 },
    })
  })

  it.each<[Side, object]>([
    ['left', { from: { from: 'center', mm: -600 }, to: { from: 'center', mm: 700 } }],
    ['right', { from: { from: 'center', mm: -700 }, to: { from: 'center', mm: 600 } }],
  ])('moves the end of a panel that is at the left on the %s side', async (side, ends) => {
    const { session } = await withShape('Accent panel', side)

    await keyOn(bandEdge('left'), '{Shift>}{ArrowLeft}{/Shift}')

    expect(onlyPart(session)).toMatchObject({
      run: { kind: 'faces', spans: [{ wallId: 'south', side, ...ends }] },
    })
  })
})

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
})
