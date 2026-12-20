// The commands that break each rule of a convex loop, once for a roof outline and once for a
// porch outline. Both owners share the five rules and word the message for their own noun.

import type { RoofEdge } from '../../model/roof'
import type { PorchEdge } from '../../model/porch'
import { setPorchOutline } from '../handlers/porch-commands'
import { setRoofOutline } from '../handlers/roof-commands'
import { FIXTURE_IDS } from './extensions-fixture'
import { entry } from './rule-breaking-entry'

type Corner = readonly [number, number]

const SIDE_MM = 4000
const SQUARE: readonly Corner[] = [
  [0, 0],
  [SIDE_MM, 0],
  [SIDE_MM, SIDE_MM],
  [0, SIDE_MM],
]
const NOTCHED_SQUARE: readonly Corner[] = [
  [0, 0],
  [SIDE_MM, 0],
  [SIDE_MM / 2, SIDE_MM / 2],
  [SIDE_MM, SIDE_MM],
  [0, SIDE_MM],
]
// A dented porch outline has an inside corner, so the rules for right-angled outlines judge it
// instead. A corner on the line of its two neighbors keeps the loop from being strictly convex.
const STRAIGHT_CORNER: readonly Corner[] = [
  [0, 0],
  [SIDE_MM / 2, 0],
  [SIDE_MM, 0],
  [SIDE_MM, SIDE_MM],
  [0, SIDE_MM],
]
const HALF_A_MILLIMETER = 0.5
const TOO_SHORT: readonly Corner[] = [
  [0, 0],
  [HALF_A_MILLIMETER, 0],
  [SIDE_MM, SIDE_MM],
]
const TWO_CORNERS: readonly Corner[] = [SQUARE[0] ?? [0, 0], SQUARE[1] ?? [0, 0]]
const NOT_FINITE: readonly Corner[] = [
  [0, 0],
  [SIDE_MM, 0],
  [Number.NaN, SIDE_MM],
]

/** The outline of a loop of corners. `idOf` names an edge by its place, so a test can repeat an id. */
function edgesOf<Edge>(
  corners: readonly Corner[],
  kind: Edge extends { kind: infer Kind } ? Kind : never,
  idOf: (index: number) => string = (index) => `loop-edge-${index}`,
): Edge[] {
  return corners.map(([x, y], index) => ({ id: idOf(index), start: { x, y }, kind }) as Edge)
}

interface Owner {
  /** A loop of corners that is not strictly convex and that this owner's convex rule refuses. */
  readonly notConvex: readonly Corner[]
  readonly command: (
    corners: readonly Corner[],
    idOf?: (index: number) => string,
  ) => ReturnType<typeof setRoofOutline> | ReturnType<typeof setPorchOutline>
}

const floorId = FIXTURE_IDS.groundFloor

const ROOF_OWNER: Owner = {
  notConvex: NOTCHED_SQUARE,
  command: (corners, idOf) =>
    setRoofOutline(floorId, FIXTURE_IDS.mainRoof, edgesOf<RoofEdge>(corners, 'eave', idOf)),
}

const PORCH_OWNER: Owner = {
  notConvex: STRAIGHT_CORNER,
  command: (corners, idOf) =>
    setPorchOutline(floorId, FIXTURE_IDS.mainPorch, edgesOf<PorchEdge>(corners, 'open', idOf)),
}

function samplesOf(owner: Owner) {
  const sameId = (): string => 'same-edge'
  return [
    entry('loop/minimum-edges', () => owner.command(TWO_CORNERS)),
    entry('loop/finite-corners', () => owner.command(NOT_FINITE)),
    entry('loop/unique-edge-ids', () => owner.command(SQUARE, sameId)),
    entry('loop/edge-length', () => owner.command(TOO_SHORT)),
    entry('loop/convex', () => owner.command(owner.notConvex)),
  ]
}

export const LOOP_RULE_SAMPLES = [...samplesOf(ROOF_OWNER), ...samplesOf(PORCH_OWNER)]
