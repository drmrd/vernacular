import type { Point, Project } from '../model/types'
import type { WallCover } from '../roof/wall-cover'
import type { PlacedBodiesOfProject } from '../scene/overlapping-roof-bodies'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { ElementEditFields } from './element-edit'
import type { ElementHitFields } from './element-hit'
import type { ElementHostFields } from './element-host'
import type { LabelContext } from './element-label'
import type { ElementSceneNode } from './element-scene-node'
import type { PlanContext, PlanPrimitive } from './plan-primitive'
import { isValidKindId } from './element-ref'
import type { ElementStore } from './element-store'

export interface DerivationContext {
  /**
   * A new array on every call, even when every entry came from a cache, so a
   * kind must not memoize on it by reference. Key on the per-floor entries.
   */
  readonly planGeometry: readonly FloorPlanGeometry[]
  /**
   * The placed roof bodies of the project, shared by the roof and porch kinds so that a set of joined
   * bodies is derived once for both. Absent in a context built by hand.
   */
  readonly placedBodies?: PlacedBodiesOfProject
}

/**
 * Derives the nodes of one kind. It gives no node for an element with nothing to place in the
 * plan, so `bounds` always has a point to read.
 */
export type NodeDeriver<Node extends ElementSceneNode> = (
  project: Project,
  context: DerivationContext,
) => readonly Node[]

/** The plan area an element takes out of the rooms on one floor. */
export interface RoomCutShape {
  readonly floorId: string
  /** A convex ring of plan corners in millimeters, wound either way. */
  readonly footprint: readonly Point[]
  /** Where the element ends, in millimeters from that floor's finished floor. */
  readonly top: number
}

export interface ElementKind<Node extends ElementSceneNode = ElementSceneNode>
  extends ElementHitFields<Node>, ElementEditFields, ElementHostFields {
  readonly id: string
  /** Absent for a kind that is derived and has no stored elements, such as the rooms. */
  readonly store?: ElementStore
  createNodeDeriver(): NodeDeriver<Node>
  planPrimitives(node: Node, context: PlanContext): readonly PlanPrimitive[]
  label(node: Node, index: number, context: LabelContext<Node>): string
  /** Absent for a kind that cuts no rooms; undefined for a node that cuts none. */
  roomCut?(node: Node): RoomCutShape | undefined
  /**
   * The surface the element puts over walls, with heights above the node's floor. Absent for a kind
   * that covers no walls; undefined for a node that covers none.
   */
  wallCover?(node: Node): WallCover | undefined
}

export interface ElementKindRegistry {
  readonly kinds: readonly ElementKind[]
  kind(id: string): ElementKind | undefined
}

function assertValidKindId(id: string): void {
  if (!isValidKindId(id)) {
    throw new Error(`Element kind id "${id}" is not valid`)
  }
}

export function createElementKindRegistry(kinds: readonly ElementKind[]): ElementKindRegistry {
  const kindsById = new Map<string, ElementKind>()
  for (const kind of kinds) {
    assertValidKindId(kind.id)
    if (kindsById.has(kind.id)) {
      throw new Error(`Element kind "${kind.id}" is registered twice`)
    }
    kindsById.set(kind.id, kind)
  }
  return {
    kinds: [...kinds],
    kind: (id) => kindsById.get(id),
  }
}
