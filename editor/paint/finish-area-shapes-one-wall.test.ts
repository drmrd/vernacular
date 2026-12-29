import { describe, expect, it } from 'vitest'
import {
  addFinishRegion,
  scopeFaces,
  type AlongRef,
  type FinishRegionPart,
  type HeightRef,
  type ScopeFace,
  type WallFaceId,
} from '../../core'
import { wainscotParts } from '../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { createEditorSession } from '../../session/testing'
import { startingShapes, type ShapeContext, type StartingShapeId } from './finish-area-shapes'

type On = 'room-walls' | 'story-exterior'
type End = 'start' | 'end'

const WRAPS: [On, StartingShapeId, string][] = [
  ['room-walls', 'wrap-corners', 'Wrap around the corners'],
  ['story-exterior', 'turn-corner', 'Turn the corner'],
]
const WHOLE: { from: AlongRef; to: AlongRef } = {
  from: { from: 'start', mm: 0 },
  to: { from: 'end', mm: 0 },
}
/** The 600 of a wall that are measured from one of its ends. */
const STRIP: Record<End, { from: AlongRef; to: AlongRef }> = {
  start: { from: WHOLE.from, to: { from: 'start', mm: 600 } },
  end: { from: { from: 'end', mm: 600 }, to: WHOLE.to },
}
const FULL_HEIGHT = { bottom: { from: 'bottom', mm: 0 }, top: { from: 'top', mm: 0 } }

const left = (wallId: string): WallFaceId => ({ wallId, side: 'left' })
const chosen = left('chosen')

/** The faces around a room in which the chosen wall meets `before` and `after` at those ends. */
function facesAround(beforeEnd: End | undefined, afterEnd: End | undefined): ScopeFace[] {
  const meeting = (wallId: string, end: End | undefined) => ({
    face: left(wallId),
    ...(end !== undefined && { end }),
  })
  return [
    { face: left('after') },
    { face: left('far') },
    { face: left('before') },
    { face: chosen, atStart: meeting('before', beforeEnd), atEnd: meeting('after', afterEnd) },
  ]
}

function partsOf(on: On, id: StartingShapeId, context: ShapeContext): FinishRegionPart[] {
  return (
    startingShapes(on)
      .find((shape) => shape.id === id)
      ?.parts(context) ?? []
  )
}

/** The one band on listed walls, with an absent end written out and the walls in the order of ids. */
function bandOnWalls(parts: readonly FinishRegionPart[]) {
  const [part, ...others] = parts
  if (part?.kind !== 'band' || part.run.kind !== 'faces' || others.length > 0) {
    throw new Error('expected one band on listed walls')
  }
  const spans = part.run.spans.map(({ wallId, side, from = WHOLE.from, to = WHOLE.to }) => ({
    wallId,
    side,
    from,
    to,
  }))
  spans.sort((one, other) => one.wallId.localeCompare(other.wallId))
  return { bottom: part.bottom, top: part.top, spans }
}

describe('the accent panel', () => {
  it('is 1200 wide in the middle of the chosen wall, from the bottom to the top', () => {
    const context = { face: chosen, faces: facesAround('end', 'start') }

    const band = bandOnWalls(partsOf('room-walls', 'accent-panel', context))

    const from = { from: 'center', mm: -600 }
    const to = { from: 'center', mm: 600 }
    expect(band).toEqual({ ...FULL_HEIGHT, spans: [{ ...chosen, from, to }] })
  })
})

describe.each(WRAPS)('the shape of %s with the id %s', (on, id, label) => {
  it('is offered under its own name with a description', () => {
    const shape = startingShapes(on).find((one) => one.id === id)

    expect(shape?.label).toBe(label)
    expect(shape?.description).toEqual(expect.stringMatching(/\S/))
  })

  it.each<[string, End, End]>([
    ['the walls run the same way round', 'end', 'start'],
    ['the neighbors are drawn the other way', 'start', 'end'],
  ])('takes the whole wall and 600 of each neighbor where %s', (_, beforeEnd, afterEnd) => {
    const context = { face: chosen, faces: facesAround(beforeEnd, afterEnd) }

    expect(bandOnWalls(partsOf(on, id, context))).toEqual({
      ...FULL_HEIGHT,
      spans: [
        { ...left('after'), ...STRIP[afterEnd] },
        { ...left('before'), ...STRIP[beforeEnd] },
        { ...chosen, ...WHOLE },
      ],
    })
  })

  it('takes nothing of a neighbor that is met between its own ends', () => {
    const context = { face: chosen, faces: facesAround(undefined, 'start') }

    expect(bandOnWalls(partsOf(on, id, context)).spans).toEqual([
      { ...left('after'), ...STRIP.start },
      { ...chosen, ...WHOLE },
    ])
  })

  it('takes nothing past a free end of the chosen wall', () => {
    const faces = [{ face: chosen }, { face: left('far') }]

    expect(bandOnWalls(partsOf(on, id, { face: chosen, faces })).spans).toEqual([
      { ...chosen, ...WHOLE },
    ])
  })
})

/** The faces around the left room of the two room house, as an area of that room has them. */
function facesOfTheLeftRoom(): ScopeFace[] {
  const session = createEditorSession(twoRoomProject())
  const room = roomNodeAt(session.getProject(), LEFT_POINT)
  const target = { kind: 'room' as const, room }
  session.dispatch(addFinishRegion({ id: 'dado', parts: wainscotParts(), target }))
  const { finishRegions = [], paint } = session.getProject()
  const geometry = session.getSceneGraph().planGeometry![0]!
  const scope = finishRegions[0]!.scope
  return scopeFaces({ geometry, wallTopMm: 2400, regions: finishRegions, paint }, scope)
}

describe('a wrap around the corners of a room', () => {
  it('takes the first and the last wall of the file for neighbors', () => {
    const context = { face: left('g-south'), faces: facesOfTheLeftRoom() }

    expect(bandOnWalls(partsOf('room-walls', 'wrap-corners', context)).spans).toEqual([
      { ...left('g-partition'), ...STRIP.start },
      { ...left('g-south'), ...WHOLE },
      { ...left('g-west'), ...STRIP.end },
    ])
  })
})

describe('the shapes of an area on the outside of a story', () => {
  const bottom = (mm: number): HeightRef => ({ from: 'bottom', mm })
  const top = (mm: number): HeightRef => ({ from: 'top', mm })

  const bands: { id: StartingShapeId; label: string; from: HeightRef; to: HeightRef }[] = [
    { id: 'base', label: 'Base', from: bottom(0), to: bottom(900) },
    { id: 'upper-band', label: 'Upper band', from: bottom(900), to: top(0) },
    { id: 'band-below-top', label: 'Band below the top', from: top(300), to: top(0) },
  ]

  it.each(bands)('offers "$label" as a band around every wall', ({ id, label, from, to }) => {
    const shape = startingShapes('story-exterior').find((one) => one.id === id)

    expect(shape?.label).toBe(label)
    expect(shape?.description).toEqual(expect.stringMatching(/\S/))
    expect(shape?.parts({ faces: [] })).toEqual([
      { kind: 'band', run: { kind: 'all' }, bottom: from, top: to },
    ])
  })
})
