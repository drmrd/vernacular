import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createFloor,
  flightCandidate,
  flightGhostPrisms,
  porchSceneNode,
  withNewPorchSteps,
  type FlightCandidate,
  type PorchContext,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { createPlacementGhostGroup, reconcilePlacementGhost } from '../index'

import { buildPorchSteps } from './porch-steps-builder'
import { RecordingProvider } from './recording-provider-test-support'

// The preview of a flight is drawn by one builder and the placed flight by another; this pins
// that the two put the steps in the same place of the world, on a floor above the ground, so a
// ghost that snaps to an edge is where the steps will stand (ADR-0292).

const FLOOR_ELEVATION_MM = 3000
const FLOOR_ID = 'floor-1'
const NEAR_THE_EAST_SIDE = { x: 6030, y: 1200 }
const SNAP_RADIUS_MM = 60
const BOX_PRECISION = 0
/** The same precision as `BOX_PRECISION`, as a distance between two vertices. */
const SAME_VERTEX_MM = 0.5
const GHOST_COLOR = '#c8a25a'

const RAISED_CONTEXT: PorchContext = {
  floor: { ...SAMPLE_PORCH_CONTEXT.floor, elevation: FLOOR_ELEVATION_MM },
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation + FLOOR_ELEVATION_MM,
}

type SnappedCandidate = Extract<FlightCandidate, { kind: 'snapped' }>

function snappedCandidate(porch: ReturnType<typeof samplePorch>): SnappedCandidate {
  const candidate = flightCandidate(
    porch,
    { point: NEAR_THE_EAST_SIDE, snapRadiusMm: SNAP_RADIUS_MM, lift: 0 },
    RAISED_CONTEXT,
  )
  if (candidate?.kind !== 'snapped') throw new Error('the aim did not snap to the east side')
  return candidate
}

function worldBoxOf(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3()
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) box.union(new THREE.Box3().setFromObject(object))
  })
  return box
}

function boxCorners(box: THREE.Box3): number[] {
  return [...box.min.toArray(), ...box.max.toArray()]
}

/** The ghost of a new flight on the east side of `empty`, and the same flight once placed. */
function ghostAndPlacedFlight(empty: ReturnType<typeof samplePorch>) {
  const candidate = snappedCandidate(empty)
  const ghost = createPlacementGhostGroup()
  reconcilePlacementGhost(ghost, {
    prisms: flightGhostPrisms(candidate, RAISED_CONTEXT),
    color: GHOST_COLOR,
    snapped: true,
  })

  const steps = withNewPorchSteps(empty, candidate.place)
  if (steps === undefined) throw new Error('the east side has no room for a flight')
  const node = porchSceneNode(
    { ...empty, steps },
    {
      floor: createFloor('Raised', {
        id: FLOOR_ID,
        elevation: FLOOR_ELEVATION_MM,
        defaultCeilingHeight: RAISED_CONTEXT.floor.defaultCeilingHeight,
      }),
      gradeElevation: RAISED_CONTEXT.gradeElevation,
    },
  )
  const floorGroup = new THREE.Group()
  floorGroup.position.y = FLOOR_ELEVATION_MM
  floorGroup.add(buildPorchSteps(node, new RecordingProvider()))
  return { ghost, node, floorGroup }
}

function worldVerticesOf(root: THREE.Object3D): THREE.Vector3[] {
  root.updateMatrixWorld(true)
  const vertices: THREE.Vector3[] = []
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const positions = object.geometry.getAttribute('position')
    for (let index = 0; index < positions.count; index += 1) {
      const vertex = new THREE.Vector3().fromBufferAttribute(positions, index)
      vertices.push(vertex.applyMatrix4(object.matrixWorld))
    }
  })
  return vertices
}

function verticesMissingFrom(
  others: readonly THREE.Vector3[],
  vertices: readonly THREE.Vector3[],
): number[][] {
  return vertices
    .filter((vertex) => others.every((other) => other.distanceTo(vertex) > SAME_VERTEX_MM))
    .map((vertex) => vertex.toArray())
}

describe('the ghost of a flight of porch steps and the steps once placed', () => {
  it('fill the same box of the world, on a floor above the ground', () => {
    const { ghost, node, floorGroup } = ghostAndPlacedFlight(samplePorch({ steps: [] }))

    const placed = boxCorners(worldBoxOf(floorGroup))
    const previewed = boxCorners(worldBoxOf(ghost))
    expect(node.flights).toHaveLength(1)
    expect(placed.every(Number.isFinite)).toBe(true)
    expect(placed[4]).toBeGreaterThan(placed[1] as number)
    previewed.forEach((value, index) => {
      expect(value).toBeCloseTo(placed[index] as number, BOX_PRECISION)
    })
  })

  it('have the same vertices, slab for slab and base for base, for a stone flight', () => {
    const empty = samplePorch({ steps: [], deckMaterial: 'stone' })

    const { ghost, node, floorGroup } = ghostAndPlacedFlight(empty)

    const placed = worldVerticesOf(floorGroup)
    const previewed = worldVerticesOf(ghost)
    expect(node.flights.map((flight) => flight.material)).toEqual(['stone'])
    expect(placed.length).toBeGreaterThan(0)
    expect(verticesMissingFrom(previewed, placed)).toEqual([])
    expect(verticesMissingFrom(placed, previewed)).toEqual([])
  })
})
