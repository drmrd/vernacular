import type * as THREE from 'three'

import type {
  ElementSceneNode,
  FinishRegion,
  FloorPlanGeometry,
  Project,
  SceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import type { SurfaceImages } from '../materials/surface-image'
import type { FurnitureModelLookup } from './furniture-element-builder'

export interface FloorBuildContext {
  readonly floor: SceneNode
  /** The materials of the floor's build lineage. */
  readonly materials: MaterialProvider
  readonly paint: Project['paint']
  readonly images: SurfaceImages | undefined
  /** The finish regions of the floor's rooms and of its outside. */
  readonly finishRegions?: readonly FinishRegion[] | undefined
  readonly models: FurnitureModelLookup | undefined
  readonly edgeOverlay: boolean
  readonly planGeometry: FloorPlanGeometry | undefined
  /** The nodes of one kind on this floor only. */
  nodesOf<Node extends ElementSceneNode>(kindId: string): readonly Node[]
}

export interface KindBuild {
  readonly group: THREE.Group
  /**
   * The objects the reconcile that produced this build dropped from the
   * previous build. When a reconcile returns `previous` itself, nothing was
   * retired this time: callers must not queue `previous.retired` again.
   */
  readonly retired: readonly THREE.Object3D[]
  /** The highest point above the floor's elevation, in millimeters. */
  readonly top: number
  /** The highest point with every ROOF_COVER object left out, in millimeters; absent when the
   *  kind builds no cover, so it is `top`. */
  readonly uncoveredTop?: number
}

export interface ElementBuilder<Node extends ElementSceneNode = ElementSceneNode> {
  readonly kind: string
  /**
   * Builds the kind's objects for `nodes`, reusing those of `previous` that
   * still stand. A reused object moves out of `previous.group` into the new
   * group; `previous` is returned as is when nothing changed.
   */
  reconcile(
    nodes: readonly Node[],
    context: FloorBuildContext,
    previous: KindBuild | undefined,
  ): KindBuild
}

/** Set on an object the view's edge overlay pass must skip (ADR-0132). */
export const SKIP_EDGE_OVERLAY = 'skipEdgeOverlay'

/**
 * Set on an object the view detaches while roofs are hidden. A builder that tags roof covers must
 * also give `uncoveredTop`, or the one-floor building top still counts its cover.
 */
export const ROOF_COVER = 'roofCover'
