import { describe, expect, it } from 'vitest'
import type { AlongRef, FinishRegionPart, HeightRef, OutlineCorner, WallFaceId } from '../../core'
import { EAST, SOUTH, WALLS } from '../plan/finish-areas-section-fixtures-test-support'
import { startingShapes, type ShapeContext } from './finish-area-shapes'

type On = Parameters<typeof startingShapes>[0]

const SURFACES: On[] = ['room-walls', 'story-exterior']

const corner = (
  [along, alongMm]: [AlongRef['from'], number],
  [up, upMm]: [HeightRef['from'], number],
): OutlineCorner => ({ along: { from: along, mm: alongMm }, up: { from: up, mm: upMm } })

const DIAGONAL: OutlineCorner[] = [
  corner(['start', 0], ['bottom', 0]),
  corner(['end', 0], ['bottom', 0]),
  corner(['start', 0], ['top', 0]),
]

/** 600 from each end of the wall, and 600 from the bottom and from the top. */
const CUSTOM: OutlineCorner[] = [
  corner(['start', 600], ['bottom', 600]),
  corner(['end', 600], ['bottom', 600]),
  corner(['end', 600], ['top', 600]),
  corner(['start', 600], ['top', 600]),
]

function shapeLabeled(on: On, label: string) {
  const shape = startingShapes(on).find((one) => one.label === label)
  if (shape === undefined) throw new Error(`no shape labeled ${label} on ${on}`)
  return shape
}

const partsOf = (on: On, label: string, context: ShapeContext): FinishRegionPart[] =>
  shapeLabeled(on, label).parts(context)

const outlineOn = (face: WallFaceId, corners: readonly OutlineCorner[]): FinishRegionPart => ({
  kind: 'outline',
  wallId: face.wallId,
  side: face.side,
  corners,
})

describe.each(SURFACES)('the shapes of an outline on %s', (on) => {
  it.each<[string, OutlineCorner[]]>([
    ['Diagonal', DIAGONAL],
    ['Custom shape', CUSTOM],
  ])('makes "%s" one outline on the wall that it starts on', (label, corners) => {
    expect(partsOf(on, label, { face: EAST, faces: WALLS })).toEqual([outlineOn(EAST, corners)])
  })

  it.each(['Diagonal', 'Custom shape'])(
    'starts "%s" on the first wall of the scope when no wall is named',
    (label) => {
      expect(partsOf(on, label, { faces: WALLS })).toMatchObject([SOUTH])
    },
  )

  it.each(['Diagonal', 'Custom shape'])('describes "%s"', (label) => {
    expect(shapeLabeled(on, label).description).toEqual(expect.stringMatching(/\S/))
  })
})

describe('the order of the shapes that are offered', () => {
  it.each<[On, string[]]>([
    [
      'room-walls',
      [
        'Wainscot',
        'Frieze',
        'Stripe',
        'Accent panel',
        'Diagonal',
        'Wrap around the corners',
        'Wrap onto the ceiling',
        'Custom shape',
      ],
    ],
    [
      'story-exterior',
      ['Base', 'Upper band', 'Band below the top', 'Turn the corner', 'Diagonal', 'Custom shape'],
    ],
  ])('on %s is the order of the design', (on, labels) => {
    expect(startingShapes(on).map(({ label }) => label)).toEqual(labels)
  })
})
