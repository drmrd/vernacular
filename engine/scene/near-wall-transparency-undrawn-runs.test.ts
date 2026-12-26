import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { ExteriorWall, JunctionFadeGroup } from '../../core'
import { prepareNearWallTransparency } from './near-wall-transparency'

const WALL_LENGTH_MM = 1000
const WALL_HEIGHT_MM = 2400
const WALL_THICKNESS_MM = 200

/** The center on the ground of the drawn mesh, away from the world origin. */
const DRAWN_CENTER = { x: 2500, z: -3000 }

/** An exterior run of its own wall along plan y = 3000, which is world z = -3000. */
function runOf(wallId: string, fromX: number): ExteriorWall {
  return {
    wallId,
    fromMm: 0,
    toMm: WALL_LENGTH_MM,
    line: { from: { x: fromX, y: 3000 }, to: { x: fromX + WALL_LENGTH_MM, y: 3000 } },
    outwardNormal: { x: 0, y: -1 },
    openingIds: [],
  }
}

const drawnRun = runOf('wall:drawn', 2000)
const undrawnRun = runOf('wall:undrawn', 3000)

/** A wall wholly under its cut, built as a mesh that has no vertices. */
function meshWithoutVertices(wallId: string): THREE.Mesh {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3))
  const mesh = new THREE.Mesh(geometry)
  mesh.userData.entityId = wallId
  return mesh
}

/** A mesh filling the stretch of {@link drawnRun}, from the ground to the wall height. */
function drawnMesh(wallId: string): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(WALL_LENGTH_MM, WALL_HEIGHT_MM, WALL_THICKNESS_MM)
  geometry.translate(DRAWN_CENTER.x, WALL_HEIGHT_MM / 2, DRAWN_CENTER.z)
  const mesh = new THREE.Mesh(geometry)
  mesh.userData.entityId = wallId
  return mesh
}

/** The fill of a pure-exterior junction where the walls of the two runs meet. */
const fadeGroup: JunctionFadeGroup = {
  edgeIndexes: [0, 1],
  exteriorWallIds: [drawnRun.wallId, undrawnRun.wallId],
  exteriorRunIndexes: [0, 1],
  fillHoldsUnconditionally: false,
}

function junctionFillMesh(): THREE.Mesh {
  const mesh = drawnMesh('')
  mesh.userData = { junctionKey: fadeGroup.edgeIndexes.join(':') }
  return mesh
}

describe('prepareNearWallTransparency for a run whose meshes have no vertices', () => {
  it('gives no wall target to an exterior run whose only mesh has no vertices', () => {
    const root = new THREE.Group().add(meshWithoutVertices(undrawnRun.wallId))

    expect(prepareNearWallTransparency(root, [undrawnRun])).toEqual([])
  })

  it('leaves the facing of an undrawn run out of the junction fill beside it', () => {
    const root = new THREE.Group().add(
      drawnMesh(drawnRun.wallId),
      meshWithoutVertices(undrawnRun.wallId),
      junctionFillMesh(),
    )

    const targets = prepareNearWallTransparency(root, [drawnRun, undrawnRun], [fadeGroup])

    const fills = targets.flatMap((target) => (target.kind === 'conditional-fill' ? [target] : []))
    expect(fills).toHaveLength(1)
    expect(fills[0]?.incidentFacings.map((facing) => facing.point)).toEqual([DRAWN_CENTER])
  })

  it('faces a run with an empty mesh and a drawn one from the center of the drawn one', () => {
    const root = new THREE.Group().add(
      meshWithoutVertices(drawnRun.wallId),
      drawnMesh(drawnRun.wallId),
    )

    expect(prepareNearWallTransparency(root, [drawnRun])).toEqual([
      expect.objectContaining({
        kind: 'wall',
        point: DRAWN_CENTER,
        yMin: 0,
        yMax: WALL_HEIGHT_MM,
      }),
    ])
  })
})
