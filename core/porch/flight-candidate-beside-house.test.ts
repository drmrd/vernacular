import { describe, expect, it } from 'vitest'
import { southBay, UPPER_FLOOR_ID, HOUSE_FLOOR_ID } from '../bay/bay-house-test-support'
import { sampleBowBay } from '../bay/bay-test-support'
import { porchDispatcher } from '../commands/handlers/porch-commands-test-support'
import { addPorchSteps } from '../commands/handlers/porch-commands'
import { EAST_STACK, SHALLOW } from '../commands/handlers/porch-steps-beside-house-test-support'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point, Project } from '../model/types'
import { flightCandidate, type FlightCandidate } from './flight-candidate'
import {
  attachedAlong,
  BESIDE,
  boxBay,
  contextOf,
  flight,
  house,
  houseWithWing,
  IN_FRONT,
  porchOf,
  twoStories,
  type PorchSides,
} from './flight-beside-house-test-support'
import { newFlightPreview } from './new-flight-preview'
import type { NewFlightPlace } from './new-porch-steps'
import { BOTH_WINDINGS } from './porch-samples-test-support'

const SNAP_RADIUS_MM = 60
const FAR_FROM_EVERY_SIDE: Point = { x: 20000, y: 20000 }
/** Beside the middle of the east edge of the shallow porch. */
const BESIDE_THE_SHALLOW_EAST: Point = { x: 2050, y: -825 }

const DEEP_BAY = house([boxBay({ depth: 900 })])

interface Arrangement {
  label: string
  project: Project
  place: number
  sides?: PorchSides
  asked?: NewFlightPlace
  floorId?: string
}

const EAST_AT_1400: NewFlightPlace = { edgeId: 'east', position: 1400 }
const SOUTH_AT_3000: NewFlightPlace = { edgeId: 'south', position: 3000 }

const ARRANGEMENTS: Arrangement[] = [
  { label: 'beside a canted bay', project: house([southBay()]), place: 1049.93 },
  { label: 'beside a box bay', project: house([boxBay()]), place: 950 },
  {
    label: 'beside a bow window',
    project: house([sampleBowBay({ side: 'negative' })]),
    place: 1179.4,
  },
  {
    label: 'on a low porch beside a bay',
    project: house([southBay({ position: 3500 })], -500),
    place: 1109.93,
  },
  {
    label: 'on an upper porch over a bay',
    project: twoStories([southBay({ position: 5000 })]),
    floorId: UPPER_FLOOR_ID,
    place: 800,
  },
  { label: 'beside a chimney', project: { ...house(), chimneys: [EAST_STACK] }, place: 790 },
  {
    label: 'reaching past the wall of a wing',
    project: houseWithWing(),
    sides: [0, 3000, -6000, -75],
    asked: { edgeId: 'east', position: 5000 },
    place: 1325,
  },
  {
    label: 'in front of a bay that comes through the front edge',
    project: house([boxBay({ position: 4000, depth: 1500 })]),
    sides: IN_FRONT,
    asked: SOUTH_AT_3000,
    place: 1425,
  },
  {
    label: 'in front of a wide deep bay',
    project: house([boxBay({ position: 4000, width: 3000, depth: 2600 })]),
    sides: IN_FRONT,
    asked: SOUTH_AT_3000,
    place: 825,
  },
  { label: 'ending short of a bay', project: house([southBay({ position: 4600 })]), place: 1400 },
  {
    label: 'under a bay on brackets',
    project: house([southBay({ support: 'bracket' })]),
    place: 1400,
  },
  {
    label: 'in front, away from a bay',
    project: house([southBay()]),
    asked: { edgeId: 'south', position: 1400 },
    place: 1400,
  },
  { label: 'with no tread beside a bay', project: house([southBay()], 0), place: 1400 },
]

const IN_BOTH_WINDINGS = ARRANGEMENTS.flatMap((arrangement) =>
  BOTH_WINDINGS.map(([winding, wound]) => ({ ...arrangement, winding, wound })),
)

function withPorchOn(project: Project, floorId: string, porch: Porch): Project {
  const floors = project.floors.map((floor) =>
    floor.id === floorId ? { ...floor, porches: [porch] } : floor,
  )
  return { ...project, floors }
}

function storedPosition(project: Project, floorId: string): number {
  const floor = project.floors.find(({ id }) => id === floorId)
  return floor?.porches?.[0]?.steps[0]?.position as number
}

describe('the preview of a new flight beside the house', () => {
  it.each(IN_BOTH_WINDINGS)(
    'is where the command stores the flight $label, $winding',
    ({ project, place, wound, sides = BESIDE, asked = EAST_AT_1400, floorId = HOUSE_FLOOR_ID }) => {
      const porch = wound(porchOf(sides))
      const withThePorch = withPorchOn(project, floorId, porch)
      const preview = newFlightPreview(porch, asked, contextOf(withThePorch, floorId))

      porchDispatcher(withThePorch).dispatch(
        addPorchSteps(floorId, porch.id, flight(asked.edgeId, asked.position)),
      )
      const stored = storedPosition(withThePorch, floorId)

      expect(stored).toBeCloseTo(place, 2)
      const previewed = preview?.flight.position as number
      expect(Math.abs(previewed - stored)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
    },
  )

  it('is nothing on an edge that the house leaves no free place', () => {
    const place = { edgeId: 'east', position: 750 }

    expect(newFlightPreview(porchOf(SHALLOW), place, contextOf(DEEP_BAY))).toBeUndefined()
  })
})

function candidateAt(porch: Porch, project: Project, point: Point): FlightCandidate | undefined {
  const aim = { point, snapRadiusMm: SNAP_RADIUS_MM, lift: 0 }
  return flightCandidate(porch, aim, contextOf(project))
}

function blockerOf(candidate: FlightCandidate | undefined) {
  return candidate?.kind === 'floating' ? candidate.blockedBy : undefined
}

describe('the candidate flight of an aim beside the house', () => {
  it('snaps over the blocked part of a partly free edge, with the flight at the free place', () => {
    const overTheBay = { x: 2100, y: -675 }

    const candidate = candidateAt(porchOf(BESIDE), house([southBay()]), overTheBay)

    expect(candidate?.kind).toBe('snapped')
    const snapped = candidate as Extract<FlightCandidate, { kind: 'snapped' }>
    expect(snapped.preview.flight.position).toBeCloseTo(1049.93, 2)
  })

  it.each([
    { label: 'the bay', project: DEEP_BAY, solid: { kind: 'bay', id: 'bay-1' } },
    {
      label: 'the chimney',
      project: { ...house(), chimneys: [EAST_STACK] },
      solid: { kind: 'chimney', id: 'east-stack' },
    },
  ])('floats over an edge that $label blocks, and says so', ({ project, solid }) => {
    const candidate = candidateAt(porchOf(SHALLOW), project, BESIDE_THE_SHALLOW_EAST)

    expect(candidate?.kind).toBe('floating')
    expect(blockerOf(candidate)).toMatchObject(solid)
  })

  it.each([
    { label: 'out of reach of every edge', porch: porchOf(SHALLOW), point: FAR_FROM_EVERY_SIDE },
    {
      label: 'at an edge that another flight fills',
      porch: porchOf(SHALLOW, [flight('east', 750)]),
      point: BESIDE_THE_SHALLOW_EAST,
    },
  ])('floats $label without blaming the house', ({ porch, point }) => {
    const candidate = candidateAt(porch, DEEP_BAY, point)

    expect(candidate?.kind).toBe('floating')
    expect(blockerOf(candidate)).toBeUndefined()
  })

  it.each([
    { label: 'the bay', project: DEEP_BAY, porch: porchOf(SHALLOW) },
    {
      label: 'the wall of a wing',
      project: houseWithWing(),
      porch: porchOf([0, 3000, -2075, -75]),
    },
  ])('is nothing when $label blocks every open edge', ({ project, porch }) => {
    const eastOnly = attachedAlong(porch, 'south', 'west')

    expect(candidateAt(eastOnly, project, BESIDE_THE_SHALLOW_EAST)).toBeUndefined()
    expect(candidateAt(eastOnly, project, FAR_FROM_EVERY_SIDE)).toBeUndefined()
  })
})
