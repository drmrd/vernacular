import type { GutterLiner } from '../model/roof'
import { joinedInPairs } from '../roof/joined-in-pairs'
import type { RoofGutterParts } from '../roof/roof-gutters'
import { joinedAlongEave } from './joined-along-eave'
import type { RoofSceneNode } from './roof-scene-node'

/**
 * The gutter parts of the bodies of one porch, with one lining along each side of a straight trough.
 * Sides that meet along one eave are of one kind and have the same heights: the front of a trough
 * never meets its back, and every body of a porch has the same trough along an eave.
 */
export function porchGutters(nodes: readonly RoofSceneNode[]): RoofGutterParts {
  return {
    floors: nodes.flatMap(({ gutters }) => gutters.floors),
    sides: joinedInPairs(
      nodes.flatMap(({ gutters }) => gutters.sides),
      joinedAlongEave,
    ),
    ends: nodes.flatMap(({ gutters }) => gutters.ends),
  }
}

/** The liner of each eave that has gutter parts in any of the bodies, by edge id. */
export function porchGutterLiners(nodes: readonly RoofSceneNode[]): Record<string, GutterLiner> {
  return Object.fromEntries(nodes.flatMap(({ gutterLiners }) => Object.entries(gutterLiners)))
}
