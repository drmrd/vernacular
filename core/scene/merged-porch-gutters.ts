import { pointsCoincide } from '../geometry/tolerance'
import type { GutterLiner } from '../model/roof'
import { joinedInPairs } from '../roof/joined-in-pairs'
import type { RoofGutterParts, RoofGutterSide } from '../roof/roof-gutters'
import type { RoofSceneNode } from './roof-scene-node'

/**
 * One side for two along one eave that meet end to end. The two are of one kind and have the same
 * heights: the front of a trough never meets its back, and every body of a porch has the same
 * trough along an eave.
 */
function joinedSide(first: RoofGutterSide, second: RoofGutterSide): RoofGutterSide | undefined {
  if (first.edgeId !== second.edgeId) return undefined
  if (pointsCoincide(first.to, second.from)) return { ...first, to: second.to }
  return pointsCoincide(second.to, first.from) ? { ...first, from: second.from } : undefined
}

/** The gutter parts of the bodies of one porch, with one lining along each side of a straight trough. */
export function porchGutters(nodes: readonly RoofSceneNode[]): RoofGutterParts {
  return {
    floors: nodes.flatMap(({ gutters }) => gutters.floors),
    sides: joinedInPairs(
      nodes.flatMap(({ gutters }) => gutters.sides),
      joinedSide,
    ),
    ends: nodes.flatMap(({ gutters }) => gutters.ends),
  }
}

/** The liner of each eave that has gutter parts in any of the bodies, by edge id. */
export function porchGutterLiners(nodes: readonly RoofSceneNode[]): Record<string, GutterLiner> {
  return Object.fromEntries(nodes.flatMap(({ gutterLiners }) => Object.entries(gutterLiners)))
}
