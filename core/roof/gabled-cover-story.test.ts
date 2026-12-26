import { describe, expect, it } from 'vitest'
import { edgeKindsForForm, gableEdgesAboveAnotherRoof, roofFormOf } from '../index'
import type { RoofForm } from '../index'
import type { Roof } from '../model/roof'
import type { Floor, Point } from '../model/types'
import { coverStoryRoofs } from './cover-story'
import { endsJoiningAnotherRoof } from './ends-joining-another-roof'
import { hip } from './ends-joining-another-roof-test-support'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { mainRoof, oneStory, sampleFloor } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { withKinds } from './roof-form-test-support'
import type { RoofGeometry } from './roof-geometry'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'

/** The form each body reads as, by its "west south east north". */
type FormsByBody = Map<string, RoofForm | 'mixed'>

interface Story {
  name: string
  corners: [x: number, y: number][]
  gableEndWalls: number
  forms: FormsByBody
}

const STORIES: Story[] = [
  {
    name: 'an L',
    corners: [
      [0, 0],
      [10000, 0],
      [10000, 6000],
      [4000, 6000],
      [4000, 10000],
      [0, 10000],
    ],
    gableEndWalls: 3,
    forms: new Map([
      ['0 0 10000 6000', 'gable'],
      ['0 0 4000 10000', 'gable'],
    ]),
  },
  {
    name: 'a T',
    corners: [
      [0, 0],
      [12000, 0],
      [12000, 6000],
      [8000, 6000],
      [8000, 10000],
      [4000, 10000],
      [4000, 6000],
      [0, 6000],
    ],
    gableEndWalls: 3,
    forms: new Map([
      ['0 0 12000 6000', 'gable'],
      ['4000 0 8000 10000', 'gable'],
    ]),
  },
  {
    name: 'a U',
    corners: [
      [0, 0],
      [14000, 0],
      [14000, 10000],
      [10000, 10000],
      [10000, 5000],
      [4000, 5000],
      [4000, 10000],
      [0, 10000],
    ],
    gableEndWalls: 4,
    forms: new Map([
      ['0 0 14000 5000', 'gable'],
      ['0 0 4000 10000', 'gable'],
      ['10000 0 14000 10000', 'gable'],
    ]),
  },
  {
    name: 'a cross',
    corners: [
      [4000, 0],
      [8000, 0],
      [8000, 4000],
      [12000, 4000],
      [12000, 8000],
      [8000, 8000],
      [8000, 12000],
      [4000, 12000],
      [4000, 8000],
      [0, 8000],
      [0, 4000],
      [4000, 4000],
    ],
    gableEndWalls: 4,
    forms: new Map([
      ['0 4000 12000 8000', 'gable'],
      ['4000 0 8000 12000', 'gable'],
    ]),
  },
  {
    name: 'an H, whose bar has both ends joined',
    corners: [
      [0, 0],
      [5000, 0],
      [5000, 4000],
      [9000, 4000],
      [9000, 0],
      [14000, 0],
      [14000, 12000],
      [9000, 12000],
      [9000, 8000],
      [5000, 8000],
      [5000, 12000],
      [0, 12000],
    ],
    gableEndWalls: 4,
    forms: new Map([
      ['0 0 5000 12000', 'gable'],
      ['9000 0 14000 12000', 'gable'],
      ['0 4000 14000 8000', 'hip'],
    ]),
  },
  {
    name: 'a wide T',
    corners: [
      [0, 0],
      [12000, 0],
      [12000, 5000],
      [10000, 5000],
      [10000, 7000],
      [2000, 7000],
      [2000, 5000],
      [0, 5000],
    ],
    gableEndWalls: 3,
    forms: new Map([
      ['0 0 12000 5000', 'gable'],
      ['2000 0 10000 7000', 'gable'],
    ]),
  },
  {
    name: 'a wide L',
    corners: [
      [0, 0],
      [12000, 0],
      [12000, 5000],
      [8000, 5000],
      [8000, 7000],
      [0, 7000],
    ],
    gableEndWalls: 3,
    forms: new Map([
      ['0 0 12000 5000', 'gable'],
      ['0 0 8000 7000', 'gable'],
    ]),
  },
]

function coverOf({ corners }: Story): Roof[] {
  const outline: Point[] = corners.map(([x, y]) => ({ x, y }))
  return coverStoryRoofs([outline], { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM })
}

function floorOf(roofs: readonly Roof[]): Floor {
  return sampleFloor('ground', 0, { roofs: [...roofs] })
}

/** The floor's roofs after the gable form is set on one of them, as the floor stands then. */
function withGableForm(roofs: readonly Roof[], roofId: string): Roof[] {
  const floor = floorOf(roofs)
  return roofs.map((roof) => {
    if (roof.id !== roofId) return roof
    const joined = endsJoiningAnotherRoof(roof, floor)
    const kinds = edgeKindsForForm(roof.outline, 'gable', joined)
    return { ...roof, outline: withKinds(roof.outline, kinds) }
  })
}

function gabledBodyByBody(covered: readonly Roof[], pressOrder: readonly Roof[]): Roof[] {
  return pressOrder.reduce<Roof[]>((roofs, { id }) => withGableForm(roofs, id), [...covered])
}

function geometriesOf(roofs: readonly Roof[]): RoofGeometry[] {
  const placed = placedRoofBodies(oneStory([...roofs]))
  return placed.map((body) => deriveJoinedRoofGeometry(body, othersOf(placed, body)))
}

function wallsWithAPiece(geometries: readonly RoofGeometry[]): number {
  return geometries
    .flatMap((geometry) => geometry.gableEndWalls)
    .filter((wall) => wall.pieces.length > 0).length
}

function extentOf(roof: Roof): string {
  const xs = roof.outline.map((edge) => Math.round(edge.start.x))
  const ys = roof.outline.map((edge) => Math.round(edge.start.y))
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].join(' ')
}

function formsOf(roofs: readonly Roof[]): FormsByBody {
  const floor = floorOf(roofs)
  return new Map(
    roofs.map((roof) => [
      extentOf(roof),
      roofFormOf(roof.outline, endsJoiningAnotherRoof(roof, floor)),
    ]),
  )
}

describe.each(STORIES)('the cover of $name, gabled body by body', (story) => {
  const covered = coverOf(story)
  const gabled = gabledBodyByBody(covered, covered)

  it('has gable-end walls only where an end is free', () => {
    expect(wallsWithAPiece(geometriesOf(gabled))).toBe(story.gableEndWalls)
  })

  it('has no gable edge above another roof', () => {
    expect(geometriesOf(gabled).flatMap(gableEdgesAboveAnotherRoof)).toEqual([])
  })

  it('reads each body as the gable form left it', () => {
    expect(formsOf(gabled)).toEqual(story.forms)
  })

  it('gives the same kinds when the bodies are gabled in the reverse order', () => {
    expect(gabledBodyByBody(covered, [...covered].reverse())).toEqual(gabled)
  })
})

describe('a cross gable that stops 2 m short of the main ridge, given the gable form', () => {
  const wing = hip('wing', [3000, -4000, 7000, 1000])
  const [, gable] = withGableForm([mainRoof(), wing], wing.id) as [Roof, Roof]
  const geometries = geometriesOf([gable, mainRoof()]).filter(({ roofId }) => roofId === gable.id)

  it('has a gable on both of its ends', () => {
    expect(gable.outline.filter((edge) => edge.kind === 'gable').map(({ id }) => id)).toEqual([
      'south',
      'north',
    ])
    expect(wallsWithAPiece(geometries)).toBe(2)
  })

  it('has a gable edge above the main roof, which the notice names', () => {
    expect(geometries.map(gableEdgesAboveAnotherRoof)).toEqual([['north']])
  })
})
