import { LENGTH_TOLERANCE_MM, type OpeningFillExtent, type OpeningSceneNode } from '../../core'

import {
  openingPlaceToWorld,
  type OpeningBoxExtents,
  type OpeningPlace,
} from './opening-fill-builder'

type Line = readonly [OpeningPlace, OpeningPlace]

/** The stretches of `along` that lie clear of the roofing. */
function clearStretches(
  along: OpeningFillExtent,
  underRoof: readonly OpeningFillExtent[],
): readonly OpeningFillExtent[] {
  return underRoof.reduce<readonly OpeningFillExtent[]>(
    (clear, roofing) =>
      clear
        .flatMap(({ min, max }) => [
          { min, max: Math.min(max, roofing.min) },
          { min: Math.max(min, roofing.max), max },
        ])
        .filter(({ min, max }) => max - min > LENGTH_TOLERANCE_MM),
    [along],
  )
}

function touches(place: number, { min, max }: OpeningFillExtent): boolean {
  return place >= min - LENGTH_TOLERANCE_MM && place <= max + LENGTH_TOLERANCE_MM
}

/**
 * The edges that the overlay draws on the box of a stone that a roof lowers, two world points each:
 * every edge, less the part of the top where the roofing lies on it. A line takes its depth from its
 * edge, so there it would show through the roofing (ADR-0297).
 */
export function loweredStoneLinePositions(
  node: OpeningSceneNode,
  { along, up, across }: OpeningBoxExtents,
  underRoof: readonly OpeningFillExtent[],
): number[] {
  const ends = [along.min, along.max]
  const frontAndBack = [across.min, across.max]
  const linesAlong = ({ min, max }: OpeningFillExtent, height: number): Line[] =>
    frontAndBack.map((side) => [
      { along: min, up: height, across: side },
      { along: max, up: height, across: side },
    ])
  const lineAcross = (end: number, height: number): Line => [
    { along: end, up: height, across: across.min },
    { along: end, up: height, across: across.max },
  ]
  const uprights = ends.flatMap((end) =>
    frontAndBack.map(
      (side): Line => [
        { along: end, up: up.min, across: side },
        { along: end, up: up.max, across: side },
      ],
    ),
  )
  const clearEnds = ends.filter((end) => !underRoof.some((roofing) => touches(end, roofing)))
  const lines = [
    ...uprights,
    ...linesAlong(along, up.min),
    ...ends.map((end) => lineAcross(end, up.min)),
    ...clearStretches(along, underRoof).flatMap((stretch) => linesAlong(stretch, up.max)),
    ...clearEnds.map((end) => lineAcross(end, up.max)),
  ]
  return lines.flat().flatMap((place) => {
    const { x, y, z } = openingPlaceToWorld(node, place)
    return [x, y, z]
  })
}
