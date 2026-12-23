import {
  midpoint,
  planToWorld,
  type Point,
  pointsCoincide,
  type RoofGutterEnd,
  type RoofGutterFloor,
  type RoofGutterParts,
  type RoofGutterSide,
  type RoofPoint,
} from '../../core'

import { floorLines, liesOn } from './roof-gutter-inset'

type Line = readonly [RoofPoint, RoofPoint]

function positionsOf(lines: readonly Line[]): number[] {
  return lines.flat().flatMap((point) => {
    const { x, y, z } = planToWorld(point, point.height)
    return [x, y, z]
  })
}

/** The edges where the trough runs on into the next one, as at an open miter. */
export function floorLinePositions(
  floor: RoofGutterFloor,
  { floors, sides, ends }: RoofGutterParts,
): number[] {
  const { edgeId, height } = floor
  const border = [
    ...sides,
    ...ends.map(({ edgeId, corners: [from, to] }) => ({ edgeId, from, to })),
    ...floors.filter((other) => other !== floor).flatMap(floorLines),
  ].filter((line) => line.edgeId === edgeId)
  const open = floorLines(floor).filter(
    ({ from, to }) => !border.some((line) => liesOn(midpoint(from, to), line)),
  )
  return positionsOf(
    open.map(
      ({ from, to }): Line => [
        { ...from, height },
        { ...to, height },
      ],
    ),
  )
}

function standsAtRakeEnd(point: Point, ends: readonly RoofGutterEnd[]): boolean {
  return ends.some(
    ({ atRake, corners }) => atRake && corners.some((corner) => pointsCoincide(corner, point)),
  )
}

/**
 * The top of a back side, and its upright edges that do not stand just behind an eave end at a
 * rake. A front side has none, because it stands just behind its fascia.
 */
export function sideLinePositions(
  { kind, from, to, bottom, top }: RoofGutterSide,
  { ends }: RoofGutterParts,
): number[] {
  if (kind === 'front') return []
  const uprights = [from, to]
    .filter((point) => !standsAtRakeEnd(point, ends))
    .map(
      (point): Line => [
        { ...point, height: bottom },
        { ...point, height: top },
      ],
    )
  return positionsOf([
    [
      { ...from, height: top },
      { ...to, height: top },
    ],
    ...uprights,
  ])
}

/**
 * The sloped top of an end, and its upright edges that do not stand just behind the fascia. An end
 * at a rake draws no upright edge, because it stands just behind the eave end.
 */
export function endLinePositions(
  { edgeId, atRake, corners }: RoofGutterEnd,
  { sides }: RoofGutterParts,
): number[] {
  const [first, second, third, fourth] = corners
  const fronts = sides.filter((side) => side.kind === 'front' && side.edgeId === edgeId)
  const uprights: Line[] = atRake
    ? []
    : [
        [first, fourth],
        [second, third],
      ]
  return positionsOf([
    [third, fourth],
    ...uprights.filter(
      ([foot]) =>
        !fronts.some(({ from, to }) => pointsCoincide(from, foot) || pointsCoincide(to, foot)),
    ),
  ])
}
