import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { roomSurfaceRef, surfaceKey, worldToPlan, type SurfaceRef } from '../../core'
import { HOUSE_CEILING_HEIGHT_MM } from '../../core/bay/bay-house-test-support'
import { border } from '../../core/scene/finish-region-ceiling-covers-test-support'
import { WIDE_ROOM, WIDE_ROOM_CENTER, stackAt } from '../../core/scene/room-cut-test-support'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'
import { structureOf } from '../scene-view/element-builder-test-support'
import { materialGroups, readPositions } from '../testing'

import {
  BORDER_CM2,
  LEFT_CEILING_CM2,
  borderHouse,
  builtRoom,
  ceilingAreas,
  ceilingMeshOf,
  ceilingTriangles,
  roomsOf,
} from './ceiling-regions-test-support'
import { addEdgeOverlay } from './edge-overlay'
import { RecordingProvider, materialNameOf } from './recording-provider-test-support'
import { partitionedHouse } from './indoor-wall-faces-test-support'
import { addRegion, wainscotHouse } from './region-wall-sections-test-support'
import { buildRoomShell } from './room-builder'
import { roomWith } from './room-cut-test-support'
import { planSurfaceUvs } from './surface-uvs'

/** The left room of the house with a border, as built and as its story has it. */
function borderedRoom(materials = new RecordingProvider()) {
  const { project, region } = borderHouse()
  const { left, right } = roomsOf(project)
  const room = builtRoom(project, left, { materials })
  const ceiling = roomSurfaceRef('room-ceiling', left)
  const names = [materialNameOf('base', ceiling), materialNameOf('base', region)]
  return { project, region, left, right, room, ceiling, names, materials }
}

const drawnMaterials = (room: THREE.Object3D): string[] => Object.keys(ceilingAreas(room)).sort()

describe('the ceiling of a room with a border region', () => {
  it('draws the region on its border and its own finish on the rest, with no area lost', () => {
    const { room, names } = borderedRoom()
    const [ceiling, border] = names as [string, string]

    expect(ceilingAreas(room)).toEqual({
      [ceiling]: LEFT_CEILING_CM2 - BORDER_CM2,
      [border]: BORDER_CM2,
    })
    const heights = ceilingTriangles(room).flatMap(({ corners }) => corners.map(({ y }) => y))
    expect([...new Set(heights.map(Math.round))]).toEqual([HOUSE_CEILING_HEIGHT_MM])
  })

  it('leaves the ceiling of the room beside it whole', () => {
    const { project, right, room, names, materials } = borderedRoom()
    expect(drawnMaterials(room)).toEqual([...names].sort())

    const beside = builtRoom(project, right, { materials })

    const ceiling = materialNameOf('base', roomSurfaceRef('room-ceiling', right))
    expect(ceilingAreas(beside)).toEqual({ [ceiling]: LEFT_CEILING_CM2 })
  })
})

describe('the ceiling of a room that a region covers whole', () => {
  it('is one mesh with one material that draws and names the region', () => {
    const project = partitionedHouse()
    const region = addRegion(project, { id: 'whole', part: border(3000) })

    const room = builtRoom(project, roomsOf(project).left, { materials: new RecordingProvider() })

    expect(ceilingAreas(room)).toEqual({ [materialNameOf('base', region)]: LEFT_CEILING_CM2 })
    const mesh = ceilingMeshOf(room)
    expect(Array.isArray(mesh.material)).toBe(false)
    expect(mesh.userData.surface).toEqual(region)
  })
})

/** The left ceiling inside a border of 450 mm, and on the border of 200 mm along its edge. */
const INSIDE_BORDER_CM2 = 146_025
const NARROW_BORDER_CM2 = 37_200

describe('the ceiling of a room with two regions that overlap', () => {
  it('draws the later region on top of the earlier one', () => {
    const { project, region: cornice } = borderHouse()
    const inner = addRegion(project, { id: 'inner', part: border(200) })
    const { left } = roomsOf(project)

    const room = builtRoom(project, left, { materials: new RecordingProvider() })

    expect(ceilingAreas(room)).toEqual({
      [materialNameOf('base', inner)]: NARROW_BORDER_CM2,
      [materialNameOf('base', cornice)]: BORDER_CM2 - NARROW_BORDER_CM2,
      [materialNameOf('base', roomSurfaceRef('room-ceiling', left))]: INSIDE_BORDER_CM2,
    })
  })

  it('draws nothing of an earlier region that the later one hides', () => {
    const project = partitionedHouse()
    addRegion(project, { id: 'inner', part: border(200) })
    const cornice = addRegion(project, { id: 'cornice', part: border() })
    const { left } = roomsOf(project)

    const room = builtRoom(project, left, { materials: new RecordingProvider() })

    expect(ceilingAreas(room)).toEqual({
      [materialNameOf('base', cornice)]: BORDER_CM2,
      [materialNameOf('base', roomSurfaceRef('room-ceiling', left))]: INSIDE_BORDER_CM2,
    })
  })
})

/** Half of the clear room of 5886 by 3886 mm less the stack of 610 by 610 mm in its middle. */
const HALF_CUT_CEILING_CM2 = 112_504
const STACK = { west: 2695, east: 3305, south: 1695, north: 2305 }

describe('the ceiling of a room that a chimney stack cuts, under a cover that reaches the stack', () => {
  it('leaves the ceiling open at the stack in the cover and beside it', () => {
    const node = roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])
    const region: SurfaceRef = { kind: 'finish-region', regionId: 'half', scope: 'room' }
    const west = [
      { x: 0, y: 0 },
      { x: WIDE_ROOM_CENTER.x, y: 0 },
      { x: WIDE_ROOM_CENTER.x, y: 9000 },
      { x: 0, y: 9000 },
    ]

    const room = buildRoomShell(node, new RecordingProvider(), {
      ceilingCovers: [{ surface: region, pieces: [west] }],
    })

    expect(ceilingAreas(room)).toEqual({
      [materialNameOf('base', region)]: HALF_CUT_CEILING_CM2,
      [materialNameOf('base', roomSurfaceRef('room-ceiling', node))]: HALF_CUT_CEILING_CM2,
    })
    const centers = ceilingTriangles(room).map(({ corners }) =>
      worldToPlan(
        corners
          .reduce((sum, corner) => sum.add(corner), new THREE.Vector3())
          .divideScalar(corners.length),
      ),
    )
    const inStack = centers.filter(
      ({ x, y }) => x > STACK.west && x < STACK.east && y > STACK.south && y < STACK.north,
    )
    expect(inStack).toEqual([])
  })
})

const placement = (width: number): SurfaceImagePlacement => ({
  tileSize: { width, height: width / 2 },
  rotationDeg: 30,
  floorElevation: 0,
})

/** The texture coordinates of the vertices that each material of the mesh draws. */
function uvsByMaterial(mesh: THREE.Mesh) {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const positions = readPositions(geometry)
  const uv = geometry.getAttribute('uv')
  return materialGroups(geometry).map(({ materialIndex, start, count }) => {
    const vertices = Array.from({ length: count }, (_, offset) => start + offset)
    return {
      material: [mesh.material].flat()[materialIndex]!.name,
      positions: vertices.flatMap((vertex) => {
        const { x, y, z } = positions[vertex]!
        return [x, y, z]
      }),
      uvs: vertices.flatMap((vertex) => [uv.getX(vertex), uv.getY(vertex)]),
    }
  })
}

describe('the texture coordinates of a ceiling with a border region', () => {
  it('lays each pattern on the ceiling from the plan point of every vertex', () => {
    const regionKey = surfaceKey(borderHouse().region)
    const placementOf = (role: SurfaceRole, ref?: SurfaceRef) =>
      role === 'base' && ref !== undefined
        ? placement(surfaceKey(ref) === regionKey ? 400 : 600)
        : undefined
    const { room, names } = borderedRoom(new RecordingProvider(placementOf))
    const [ceiling, border] = names as [string, string]

    const drawn = uvsByMaterial(ceilingMeshOf(room))

    expect(drawn.map(({ material }) => material).sort()).toEqual([...names].sort())
    const tiles = { [ceiling]: placement(600), [border]: placement(400) }
    for (const { material, positions, uvs } of drawn) {
      const expected = planSurfaceUvs(positions, 'down', tiles[material]!)
      expect(uvs).toHaveLength(expected.length)
      uvs.forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 4))
    }
  })
})

describe('the ceiling of a room with no ceiling region', () => {
  it('is one mesh with one material that names the ceiling, as with no region at all', () => {
    const { project } = wainscotHouse()
    const { left } = roomsOf(project)
    const materials = new RecordingProvider()

    const room = builtRoom(project, left, { materials })

    const mesh = ceilingMeshOf(room)
    expect(Array.isArray(mesh.material)).toBe(false)
    expect(mesh.userData.surface).toEqual(roomSurfaceRef('room-ceiling', left))
    expect(structureOf(room).slice(1)).toEqual(
      structureOf(buildRoomShell(left, materials)).slice(1),
    )
  })

  it('leaves the floor of a room with a ceiling region uncut', () => {
    const { room, left, materials } = borderedRoom()
    const slabsOf = (group: THREE.Object3D) =>
      structureOf(group)
        .slice(1)
        .filter(({ materialNames }) => !materialNames.some((name) => name.startsWith('base|')))

    const uncut = slabsOf(buildRoomShell(left, materials))

    expect(uncut.length).toBeGreaterThan(0)
    expect(slabsOf(room)).toEqual(uncut)
  })
})

/** The inside of the left room: its faces lie 75 mm inside the center lines of its walls. */
const INSIDE = { west: 75, east: 3925, south: 75, north: 5925 }
const PERIMETER_MM = 2 * (INSIDE.east - INSIDE.west + INSIDE.north - INSIDE.south)

/** Whether a world point lies over a side of the left room. */
function isOnOutline({ x, z }: THREE.Vector3): boolean {
  const offsets = [x - INSIDE.west, x - INSIDE.east, -z - INSIDE.south, -z - INSIDE.north]
  return offsets.some((offset) => Math.abs(offset) < 0.5)
}

/** The two ends of each line that the overlay draws on the mesh. */
function overlaySegments(mesh: THREE.Mesh): [THREE.Vector3, THREE.Vector3][] {
  const ends = mesh.children
    .filter((child): child is THREE.LineSegments => child instanceof THREE.LineSegments)
    .flatMap(({ geometry }) => readPositions(geometry))
    .map(({ x, y, z }) => new THREE.Vector3(x, y, z))
  return Array.from({ length: ends.length / 2 }, (_, line) => [
    ends[2 * line]!,
    ends[2 * line + 1]!,
  ])
}

describe('the edge overlay on a ceiling with a border region', () => {
  it('draws the outline of the ceiling and no line along a cut', () => {
    const { room, names } = borderedRoom()
    expect(drawnMaterials(room)).toEqual([...names].sort())

    addEdgeOverlay(room)

    const segments = overlaySegments(ceilingMeshOf(room))
    const inside = segments.filter(
      ([from, to]) => !isOnOutline(from.clone().add(to).multiplyScalar(0.5)),
    )
    const length = segments.reduce((sum, [from, to]) => sum + from.distanceTo(to), 0)
    expect(inside).toEqual([])
    expect(length).toBeCloseTo(PERIMETER_MM, 0)
  })
})
