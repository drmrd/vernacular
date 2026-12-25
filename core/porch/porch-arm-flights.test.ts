import { describe, expect, it } from 'vitest'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { projectWithPorches } from '../commands/handlers/porch-commands-test-support'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { createPorch } from './create-porch'
import { SAMPLE_SUPPORTS } from './porch-inside-corner-samples-test-support'
import { porchArmPlacement, type PorchArmPlacement } from './porch-arm'
import { houseWalls } from './porch-placement-across-a-corner-test-support'

const PORCH_ID = 'porch-front'
const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

function flight(id: string, position: number) {
  return { id, edgeId: 'south', position, width: FLIGHT_WIDTH_MM, treadDepth: TREAD_DEPTH_MM }
}

/** A porch 8000 long and 2000 deep on the south face (y = 0) of the house, with these flights. */
function frontPorch(flights: Porch['steps']): Porch {
  return createPorch({
    id: PORCH_ID,
    edges: [
      { id: 'south', start: { x: 0, y: -2000 } },
      { id: 'east', start: { x: 8000, y: -2000 } },
      { id: 'north', start: { x: 8000, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: 0, y: 0 } },
    ],
    deckDrop: 450,
    plateHeight: 2400,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: 0.25, overhang: 300 },
    steps: flights,
  })
}

function addArm(porch: Porch, arm: readonly Point[]): PorchArmPlacement {
  const project = projectWithPorches({ ground: [porch] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = houseWalls({})
  return porchArmPlacement(project, { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }, arm)
}

function joined(placement: PorchArmPlacement): { outline: PorchEdge[]; steps: Porch['steps'] } {
  if (!('outline' in placement)) throw new Error(`Expected an outline, got ${placement.refusal}`)
  return placement
}

/** An entry bay x in [3000, 5000] that reaches 1500 south of the porch; the south side splits there. */
const ENTRY_BAY = corners([3000, -3500], [5000, -3500], [5000, -1000], [3000, -1000])

function startingAt(outline: readonly PorchEdge[], x: number, y: number): PorchEdge {
  const found = outline.find((edge) => edge.start.x === x && edge.start.y === y)
  if (found === undefined) throw new Error(`No edge starts at (${x}, ${y})`)
  return found
}

describe('porchArmPlacement of an entry bay on a porch with a flight', () => {
  it('moves a flight east of the bay to the part of the split edge that it stands on', () => {
    const porch = frontPorch([flight('steps-east', 6500)])

    const { outline, steps } = joined(addArm(porch, ENTRY_BAY))

    expect(steps).toEqual([
      {
        ...flight('steps-east', 1500),
        edgeId: startingAt(outline, 5000, -2000).id,
      },
    ])
  })

  it('drops a flight whose middle is under the bay though half of it is clear of the bay', () => {
    const porch = frontPorch([flight('steps-half-under', 3200)])

    expect(joined(addArm(porch, ENTRY_BAY)).steps).toEqual([])
  })

  it('keeps a flight on a front that the joining moves by 0.6 mm', () => {
    const porch = frontPorch([flight('steps', 4000)])
    const arm = corners([8000, -2000.6], [10000, -2000.6], [10000, -600], [8000, -600])

    const { outline, steps } = joined(addArm(porch, arm))

    expect(outline.find((edge) => edge.id === 'south')?.start.y).toBe(-2000.6)
    expect(steps).toEqual([
      { ...flight('steps', 4000), position: expect.closeTo(4000) as unknown as number },
    ])
  })

  it('refuses a rectangle inside the porch, which adds nothing to it', () => {
    const inside = corners([2000, -1500], [4000, -1500], [4000, -500], [2000, -500])

    expect(addArm(frontPorch([]), inside)).toEqual({ refusal: 'no-porch-fits' })
  })

  it('refuses a rectangle inside the house, which does not touch it', () => {
    const inTheHouse = corners([2000, 1000], [4000, 1000], [4000, 3000], [2000, 3000])

    expect(addArm(frontPorch([]), inTheHouse)).toEqual({ refusal: 'does-not-touch' })
  })
})
