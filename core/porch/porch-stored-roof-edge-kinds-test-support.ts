import type { RoofEdgeKind } from '../model/roof'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point, Project } from '../model/types'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { projectWithPorches } from '../commands/handlers/porch-commands-test-support'
import { withResizedEdgesMarked } from '../scene/porch-edit'
import { createPorch } from './create-porch'
import type { PorchHandle } from './porch-handles'
import { porchResized } from './porch-handles'
import { SAMPLE_SUPPORTS } from './porch-inside-corner-samples-test-support'
import { houseWalls } from './porch-placement-across-a-corner-test-support'
import { porchRoofEdge } from './porch-roof'

export const PORCH_ID = 'porch-kinds'

const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400
const ROOF_PITCH = 0.25
const ROOF_OVERHANG_MM = 300
const RECTANGLE_DEPTH_MM = 2000

/** One edge of a porch as a file stores it: `roofEdge` is what the person or the starting porch stored. */
export interface StoredEdge {
  id: string
  x: number
  y: number
  attached?: true
  roofEdge?: RoofEdgeKind
}

/** A porch of these edges, counterclockwise, on supports and a roof that the rules accept. */
export function storedPorch(edges: readonly StoredEdge[]): Porch {
  return createPorch({
    id: PORCH_ID,
    edges: edges.map(({ id, x, y, attached, roofEdge }) => ({
      id,
      start: { x, y },
      kind: attached === undefined ? 'open' : 'attached',
      ...(roofEdge !== undefined && { roofEdge }),
    })),
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
  })
}

/**
 * A rectangle 8000 across from x = 1000 to 9000 whose back edge `north` is at y = `backY`, and whose
 * front edge `south` is 2000 from it. As the starting porch stores them, an open edge has an eave
 * and an attached edge `abutting`. The face of the house is the line y = 0.
 */
export function rectanglePorch(backY: number, attached: boolean): Porch {
  const deepest = backY - RECTANGLE_DEPTH_MM
  return storedPorch([
    { id: 'south', x: 1000, y: deepest, roofEdge: 'eave' },
    { id: 'east', x: 9000, y: deepest, roofEdge: 'eave' },
    {
      id: 'north',
      x: 9000,
      y: backY,
      roofEdge: attached ? 'abutting' : 'eave',
      ...(attached && { attached: true as const }),
    },
    { id: 'west', x: 1000, y: backY, roofEdge: 'eave' },
  ])
}

/**
 * An L-shaped porch: a bar from x = 1000 to 9000 and from y = -3000 to -1500, with a leg 2000 wide
 * at the west end of the bar that reaches to `legEndY`. The porch has an inside corner at
 * (3000, -1500). When the leg reaches the face of the house at y = 0 its end is attached.
 */
export function legPorch(legEndY: number): Porch {
  const attached = legEndY === 0
  return storedPorch([
    { id: 'south', x: 1000, y: -3000, roofEdge: 'eave' },
    { id: 'east', x: 9000, y: -3000, roofEdge: 'eave' },
    { id: 'bar-back', x: 9000, y: -1500, roofEdge: 'eave' },
    { id: 'leg-side', x: 3000, y: -1500, roofEdge: 'eave' },
    {
      id: 'leg-end',
      x: 3000,
      y: legEndY,
      roofEdge: attached ? 'abutting' : 'eave',
      ...(attached && { attached: true as const }),
    },
    { id: 'west', x: 1000, y: legEndY, roofEdge: 'eave' },
  ])
}

/**
 * A porch with a bay that reaches to the house: a bar from x = 1000 to 9000 and from y = -3000 to
 * -1000, and a bay from x = 3000 to 5000 on it, whose end is attached on the face y = 0.
 */
export function bayToTheHousePorch(): Porch {
  return storedPorch([
    { id: 'south', x: 1000, y: -3000, roofEdge: 'eave' },
    { id: 'east', x: 9000, y: -3000, roofEdge: 'eave' },
    { id: 'back-east', x: 9000, y: -1000, roofEdge: 'eave' },
    { id: 'bay-east', x: 5000, y: -1000, roofEdge: 'eave' },
    { id: 'bay-end', x: 5000, y: 0, roofEdge: 'abutting', attached: true },
    { id: 'bay-west', x: 3000, y: 0, roofEdge: 'eave' },
    { id: 'back-west', x: 3000, y: -1000, roofEdge: 'eave' },
    { id: 'west', x: 1000, y: -1000, roofEdge: 'eave' },
  ])
}

export function edgeNamed(outline: readonly PorchEdge[], id: string): PorchEdge {
  const found = outline.find((edge) => edge.id === id)
  if (found === undefined) throw new Error(`The outline has no edge ${id}`)
  return found
}

/** The outline that a handle dragged to the point gives, with its edges marked from the house. */
export function draggedOutline(
  porch: Porch,
  handle: Pick<PorchHandle, 'kind' | 'edgeId'>,
  to: Point,
): PorchEdge[] {
  const resized = porchResized(porch, handle, to)
  if (resized === undefined) throw new Error('The drag gives no outline')
  return withResizedEdgesMarked(porch, resized, houseWalls({}))
}

/** The kind that an edge's roof has: what is stored, else the default for its kind. */
export function roofKindOf(edge: PorchEdge): RoofEdgeKind {
  return porchRoofEdge(edge).kind
}

/** The ids of the edges that have an eave on the house or an abutting kind in the open. */
export function misfitEdgeIds(outline: readonly PorchEdge[]): string[] {
  return outline
    .filter((edge) => roofKindOf(edge) === (edge.kind === 'attached' ? 'eave' : 'abutting'))
    .map((edge) => edge.id)
}

/** A project whose ground floor has the house and this porch. */
export function projectWithPorchOnTheHouse(porch: Porch): Project {
  const project = projectWithPorches({ ground: [porch] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = houseWalls({})
  return project
}

export const FLOOR_REF = { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }
