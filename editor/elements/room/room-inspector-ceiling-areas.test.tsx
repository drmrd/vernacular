import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import {
  builtinInteriorWallCoverings,
  finishRegionRef,
  getEntry,
  setRoomPurpose,
  treatmentForPattern,
  type Point,
  type Project,
} from '../../../core'
import { regionKey } from '../../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { PARLOR_RECORD_ID } from '../../../core/commands/testing/room-record-fixtures'
import { createEditorSession } from '../../../session/testing'
import { installFakeClock } from '../../plan/live-field-test-support'
import { cornersOf, ring } from '../../plan/face-strip-test-support'
import { PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { addShape, offeredShapes } from '../wall/wall-inspector-areas-test-support'
import { click, onlyRegion } from './room-inspector-areas-test-support'
import {
  bandOf,
  CEILING_SHAPES,
  ellRoom,
  endsOf,
  fiveWallRoom,
  insideOf,
  lineOf,
  narrowRoom,
  outlineCornersOf,
  placesOf,
  plainRoom,
  renderOnCeilingAreas,
  roomNorthOfAThinWall,
  steppedRoom,
  threeWallRoom,
} from './room-inspector-ceiling-areas-test-support'
import { renderWithRoomSelected } from './room-inspector-walls-test-support'

installFakeClock()

const STRIPED = getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!
const FACE_MM = 50
const THIN_FACE_MM = 25
const PANEL_MM = 600

const PANELS: [string, Project, Point[]][] = [
  ['a plain room', plainRoom(), ring([650, 650], [4350, 650], [4350, 3350], [650, 3350])],
  ['a room 1500 across', narrowRoom(), ring([550, 550], [1050, 550], [1050, 1050], [550, 1050])],
  [
    'an L',
    ellRoom(),
    ring([650, 650], [5350, 650], [5350, 1350], [2350, 1350], [2350, 3350], [650, 3350]),
  ],
]

async function withShape(shape: string, project: Project = plainRoom()) {
  const rendered = await renderOnCeilingAreas(project)
  await addShape(shape)
  return rendered
}

describe('"An area" of the ceiling of a room', () => {
  it('offers a border, a division, and a panel', async () => {
    await renderOnCeilingAreas()

    expect(await offeredShapes(CEILING_SHAPES)).toEqual(CEILING_SHAPES)
  })

  it('makes "Border" a strip 450 deep along every wall of the room', async () => {
    const { current, session } = await withShape('Border')

    expect(onlyRegion(current()).scope.kind).toBe('room')
    expect(bandOf(session)).toEqual({ kind: 'ceiling-band', run: { kind: 'all' }, depthMm: 450 })
  })

  it.each([
    { walls: 'four', project: plainRoom(), opposite: 'north', inTheMiddle: true },
    { walls: 'five', project: fiveWallRoom(), opposite: 'north', inTheMiddle: false },
    { walls: 'three', project: threeWallRoom(), opposite: 'east', inTheMiddle: false },
  ])(
    'divides a ceiling of $walls walls straight across from the middle of its first wall',
    async ({ project, opposite, inTheMiddle }) => {
      const { session } = await withShape('Divide the ceiling', project)

      const { from, to } = lineOf(session)
      expect(from).toMatchObject({ wallId: 'south', side: 'left' })
      expect(from.along).toEqual({ from: 'center', mm: 0 })
      expect(to).toMatchObject({ wallId: opposite, side: 'left' })
      expect(to.along.from).toBe('center')
      expect(Math.abs(to.along.mm) < 1).toBe(inTheMiddle)
      const [start, end] = endsOf(session)
      expect(end.x).toBeCloseTo(start.x, 0)
      expect(insideOf(session, 'south', start)).toBeCloseTo(FACE_MM, 0)
      expect(insideOf(session, opposite, end)).toBeCloseTo(FACE_MM, 0)
    },
  )

  it.each(PANELS)('lays a panel in %s along its walls', async (_, project, corners) => {
    const { session } = await withShape('Panel', project)

    const stored = outlineCornersOf(session)

    expect(stored).toHaveLength(corners.length)
    expect(cornersOf(placesOf(session, stored))).toEqual(cornersOf(corners))
  })

  it('moves a panel closer to the walls where it would cross itself further in', async () => {
    const { session } = await withShape('Panel', steppedRoom())

    const stored = outlineCornersOf(session)

    expect(stored).toHaveLength(6)
    const places = placesOf(session, stored).map(({ x, y }) => ({
      x: Math.round(x),
      y: Math.round(y),
    }))
    expect(cornersOf(places)).toEqual(
      cornersOf(ring([249, 304], [4199, 304], [4199, 249], [4472, 249], [1083, 4351], [249, 4351])),
    )
    expect(screen.queryByText(/not drawn|crosses itself/)).not.toBeInTheDocument()
  })

  it('keeps a panel 600 from both walls of every corner of a room of three walls', async () => {
    const { session } = await withShape('Panel', threeWallRoom())

    const places = placesOf(session, outlineCornersOf(session))

    expect(places).toHaveLength(3)
    for (const place of places) {
      const inside = ['south', 'east', 'west'].map((wall) => insideOf(session, wall, place))
      const [first, second, third] = inside.sort((a, b) => a - b)
      expect(first).toBeCloseTo(FACE_MM + PANEL_MM, 0)
      expect(second).toBeCloseTo(FACE_MM + PANEL_MM, 0)
      expect(third).toBeGreaterThan(FACE_MM + PANEL_MM + 1)
    }
  })

  it('goes past a short piece of wall in a sharp corner, 600 from the walls beside it', async () => {
    const { session } = await withShape('Panel', roomNorthOfAThinWall())

    const places = placesOf(session, outlineCornersOf(session))

    expect(places).toHaveLength(4)
    expect(screen.queryByText(/crosses itself/)).not.toBeInTheDocument()
    const [inSharpCorner] = places.filter(({ x }) => x < 2500).sort((a, b) => a.y - b.y)
    expect(insideOf(session, 'west', inSharpCorner!)).toBeCloseTo(FACE_MM + PANEL_MM, 0)
    expect(insideOf(session, 'across', inSharpCorner!)).toBeCloseTo(THIN_FACE_MM + PANEL_MM, 0)
  })
})

describe('the finish of an area of a ceiling', () => {
  it('takes a color, stored for the area alone', async () => {
    const { current, surfaceSelection } = await withShape('Border')
    const region = onlyRegion(current())
    expect(surfaceSelection.getActiveSurface()).toEqual(finishRegionRef(region))

    await click(button(PALETTE_COLOR.name))

    expect(Object.keys(current().paint ?? {})).toEqual([regionKey(region.id)])
    const stored = current().paint?.[regionKey(region.id)]
    expect(stored).toMatchObject({ kind: 'solid', color: PALETTE_COLOR.color })
  })

  it('takes an interior wall covering', async () => {
    const { current } = await withShape('Border')

    await click(screen.getByRole('radio', { name: STRIPED.name }))

    const stored = current().paint?.[regionKey(onlyRegion(current()).id)]
    expect(stored).toEqual(treatmentForPattern(STRIPED))
  })
})

describe('the ceiling of a room that is open to the sky', () => {
  it('offers no area', async () => {
    const project = twoRoomProject()
    const roomId = roomNodeAt(project, LEFT_POINT).id
    const session = createEditorSession(project)
    session.dispatch(setRoomPurpose({ roomId, recordId: PARLOR_RECORD_ID }, 'courtyard'))
    renderWithRoomSelected(session.getProject())

    await click(button('Ceiling'))

    expect(screen.queryByRole('button', { name: 'An area' })).not.toBeInTheDocument()
  })
})
