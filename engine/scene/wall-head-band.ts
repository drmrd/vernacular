import type * as THREE from 'three'

import {
  effectiveWallThickness,
  linePath,
  pathEnd,
  pathStart,
  pointAlong,
  wallHeight,
  type WallSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { markOpenStretchSpan } from './wall-span'
import { buildWallMesh } from './wall-prism'

/** A stretch of a wall in millimeters from its start, with the height of its head above the floor. */
interface HeadedStretch {
  from: number
  to: number
  headHeight: number
}

/**
 * Adds to `group` the bands of host wall over the open stretches of `walls` that have a head:
 * each stands across its stretch from the head height to the top of the wall, carries the
 * wall's id, and records its stretch as an open one so the near-wall fade gives it to a run
 * beside it.
 */
export function addHeadBands(
  group: THREE.Group,
  walls: readonly WallSceneNode[],
  materials: MaterialProvider,
): void {
  for (const wall of walls) {
    for (const { from, to, headHeight } of wall.openStretches ?? []) {
      if (headHeight !== undefined) group.add(headBand(wall, { from, to, headHeight }, materials))
    }
  }
}

function headBand(
  wall: WallSceneNode,
  { from, to, headHeight }: HeadedStretch,
  materials: MaterialProvider,
): THREE.Mesh {
  const band: WallSceneNode = {
    ...wall,
    path: linePath(pointAlong(wall.path, from), pointAlong(wall.path, to)),
    height: wallHeight(wall) - headHeight,
    thickness: effectiveWallThickness(wall),
  }
  const mesh = buildWallMesh(band, materials)
  mesh.geometry.translate(0, headHeight, 0)
  markOpenStretchSpan(mesh, pathStart(wall.path), {
    start: pathStart(band.path),
    end: pathEnd(band.path),
  })
  return mesh
}
