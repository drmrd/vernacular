import { type CutTrough, cutTroughsOf } from './joined-roof-gutters'
import { visibleFacesOfEach, withNamedEdges, type BodyEdges } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofFace } from './roof-faces'

/** One of several joined bodies, with its visible faces, its named edges, and its cut troughs. */
export interface JoinedBody extends BodyEdges {
  cutTroughs: readonly CutTrough[]
}

/** Roof bodies that are joined with each other, in pass order. */
export type JoinedBodySet = readonly JoinedBody[]

export function joinedBodySetOf(bodies: readonly PlacedRoofBody[]): JoinedBodySet {
  return withNamedEdges(visibleFacesOfEach(bodies)).map((body, _, all) => {
    const others = all.filter((other) => other !== body).map(({ placed }) => placed)
    return { ...body, cutTroughs: cutTroughsOf(body.placed, others) }
  })
}

/** The set of the given bodies, derived on the first call for them and then kept. */
export type JoinedBodySets = (bodies: readonly PlacedRoofBody[]) => JoinedBodySet

/**
 * The sets of the bodies of one pass, so bodies that are joined with the same ones share one set. The
 * order of a body names it, so every body must come from that pass.
 */
export function joinedBodySetsOfPass(): JoinedBodySets {
  const setsByOrders = new Map<string, JoinedBodySet>()
  return (bodies) => {
    const orders = bodies.map(({ order }) => order)
    const key = orders.sort((first, second) => first - second).join()
    const set = setsByOrders.get(key) ?? joinedBodySetOf(bodies)
    setsByOrders.set(key, set)
    return set
  }
}

/** The visible faces of the placed body, one of the set. */
export function facesIn(set: JoinedBodySet, placed: PlacedRoofBody): RoofFace[] {
  return set.filter((body) => body.placed === placed).flatMap((body) => body.faces)
}
