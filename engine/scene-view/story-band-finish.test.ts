import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  deriveSceneGraph,
  solidTreatment,
  surfaceKey,
  type Project,
  type SurfaceRef,
} from '../../core'
import { ONE_ROOM, houseUnder, upperRoomAt } from '../../core/scene/outer-wall-faces-test-support'
import {
  ABOVE_THE_FLOOR_MM,
  FACET_SIGHTS,
  IN_THE_BAND_MM,
  IN_THE_ORIEL_BAND_MM,
  TWO_WALLS_IN_LINE,
  drawnAt,
  faceOf,
  fromMinusY,
  houseWithOriel,
  lookOf,
  sceneOfHouse,
} from '../scene/room-band-wall-face-test-support'
import { buildRoomShell } from '../scene/room-builder'
import type { Sight } from '../scene/room-slab-band-test-support'
import { materialNameOf, RecordingProvider } from '../scene/recording-provider-test-support'
import type { SurfaceImages } from '../materials/surface-image'

// The band between two stories is the foot of the wall above it: it shows the finish of that wall
// face, and the pattern runs on across the joint.

/** The band lies this far under the floor of the upper story, in the space of its room. */
const BELOW_THE_FLOOR_MM = IN_THE_BAND_MM - 3000
const STEP_MM = 100
const UV_PLACES = 4
const BLUE = '#225588'
const RED = '#883322'
const GREEN = '#338844'

const FIRST = { x: 750, face: faceOf('upper-0', 'right'), role: 'exteriorFace' as const }
const BACKWARD = { x: 2250, face: faceOf('upper-1', 'left'), role: 'interiorFace' as const }

const painted = (entries: readonly (readonly [SurfaceRef, string])[]): Project['paint'] =>
  Object.fromEntries(
    entries.map(([ref, hex]) => [surfaceKey(ref), solidTreatment(colorFromHex(hex), 'matte')]),
  )

const FINISHES = painted([
  [FIRST.face, BLUE],
  [BACKWARD.face, RED],
  [faceOf('upper-1', 'right'), GREEN],
])

describe('the material of the band', () => {
  it.each([FIRST, BACKWARD])(
    'is asked for with the role and surface of the wall face, at x $x',
    ({ x, face, role }) => {
      const graph = deriveSceneGraph(houseUnder(TWO_WALLS_IN_LINE))
      const room = upperRoomAt(graph, { x: 500, y: 500 })
      const group = buildRoomShell(room, new RecordingProvider())
      group.updateMatrixWorld(true)

      const { material } = drawnAt(group, fromMinusY(x), BELOW_THE_FLOOR_MM)

      expect(material.name).toBe(materialNameOf(role, face))
    },
  )

  /** How the band and the wall face above it look, at both places along the two walls in line. */
  function acrossTheJoint(paint?: Project['paint']) {
    const { root } = sceneOfHouse(houseUnder(TWO_WALLS_IN_LINE), { paint })
    return [FIRST, BACKWARD].map(({ x }) => ({
      band: lookOf(drawnAt(root, fromMinusY(x), IN_THE_BAND_MM).material),
      wall: lookOf(drawnAt(root, fromMinusY(x), ABOVE_THE_FLOOR_MM).material),
    }))
  }

  it('looks like the wall face above, unpainted', () => {
    for (const { band, wall } of acrossTheJoint()) expect(band).toEqual(wall)
  })

  it('looks like the wall face above, painted', () => {
    const drawn = acrossTheJoint(FINISHES)

    for (const { band, wall } of drawn) expect(band).toEqual(wall)
    expect(drawn.map(({ band }) => band.color)).toEqual([BLUE, RED])
  })
})

const TILE = { width: 700, height: 400 }
const TURNED_DEG = 30

const imageOn = (refs: readonly SurfaceRef[], texture: THREE.Texture): SurfaceImages =>
  Object.fromEntries(
    refs.map((ref) => [
      surfaceKey(ref),
      { appearance: { texture, tileSize: TILE }, rotationDeg: TURNED_DEG },
    ]),
  )

/** Checks that the coordinates in the band carry on the straight line that the wall above draws. */
function expectTheSamePattern(root: THREE.Object3D, sight: Sight, band: number) {
  const wall = drawnAt(root, sight, ABOVE_THE_FLOOR_MM)
  const higher = drawnAt(root, sight, ABOVE_THE_FLOOR_MM + STEP_MM)
  const below = drawnAt(root, sight, band)
  const steps = (ABOVE_THE_FLOOR_MM - band) / STEP_MM

  expect(wall.material.map).toBeTruthy()
  expect(lookOf(below.material)).toEqual(lookOf(wall.material))
  expect(below.uv, 'coordinates in the band').toBeDefined()
  for (const axis of ['x', 'y'] as const) {
    const expected = wall.uv![axis] - steps * (higher.uv![axis] - wall.uv![axis])
    expect(below.uv![axis], axis).toBeCloseTo(expected, UV_PLACES)
  }
}

describe('the pattern on the band', () => {
  it.each([FIRST, BACKWARD])('runs on from the wall face above, at x $x', ({ x, face }) => {
    const images = imageOn([face], new THREE.Texture())
    const { root } = sceneOfHouse(houseUnder(TWO_WALLS_IN_LINE), { images })

    expectTheSamePattern(root, fromMinusY(x), IN_THE_BAND_MM)
  })

  it.each(FACET_SIGHTS)('runs on from $facet of a bay', ({ sight }) => {
    const walls = ['bay:bay-1:facet:0', 'bay:bay-1:facet:1', 'bay:bay-1:facet:2']
    const images = imageOn(
      walls.flatMap((wall) => [faceOf(wall, 'left'), faceOf(wall, 'right')]),
      new THREE.Texture(),
    )
    const { root } = sceneOfHouse(houseWithOriel(), { images })

    expectTheSamePattern(root, sight, IN_THE_ORIEL_BAND_MM)
  })
})

describe('the band in a view that is up to date', () => {
  const graph = deriveSceneGraph(houseUnder(ONE_ROOM))
  const sight = fromMinusY(1500)

  it.each([
    ['paint', { paint: painted([[FIRST.face, BLUE]]) }],
    ['image', { images: imageOn([FIRST.face], new THREE.Texture()) }],
  ])('follows the wall above when only its %s changes, and back', (_name, finish) => {
    const { view } = sceneOfHouse(houseUnder(ONE_ROOM))
    const show = (changes: object) => {
      view.update({ graph, edgeOverlay: false, showRoof: true, ...changes })
      view.root.updateMatrixWorld(true)
      return {
        band: lookOf(drawnAt(view.root, sight, IN_THE_BAND_MM).material),
        wall: lookOf(drawnAt(view.root, sight, ABOVE_THE_FLOOR_MM).material),
      }
    }
    const bare = show({})

    const finished = show(finish)

    expect(finished.band).toEqual(finished.wall)
    expect(finished.band).not.toEqual(bare.band)
    expect(show({}).band).toEqual(bare.band)
  })
})
