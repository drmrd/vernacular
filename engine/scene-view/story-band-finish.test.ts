import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  deriveSceneGraph,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  ONE_ROOM,
  houseUnder,
  upperRoomAt,
  type UpperLine,
} from '../../core/scene/outer-wall-faces-test-support'
import { LOWER, UPPER } from '../../core/scene/sides-over-ceiling-test-support'
import {
  ABOVE_THE_FLOOR_MM,
  FACET_SIGHTS,
  IN_THE_BAND_MM,
  IN_THE_ORIEL_BAND_MM,
  SIDES_OF_ONE_ROOM,
  TWO_WALLS_IN_LINE,
  drawnAt,
  expectTheSamePattern,
  faceOf,
  fromMinusY,
  houseWithOriel,
  lookOf,
  sceneOfHouse,
} from '../scene/room-band-wall-face-test-support'
import { buildRoomShell } from '../scene/room-builder'
import { materialNameOf, RecordingProvider } from '../scene/recording-provider-test-support'
import type { SurfaceImages } from '../materials/surface-image'
import { withPaintEntries } from './scene-view-test-support'

// The band between two stories is the foot of the wall above it: it shows the finish of that wall
// face, and the pattern runs on across the joint.

/** The band lies this far under the floor of the upper story, in the space of its room. */
const BELOW_THE_FLOOR_MM = IN_THE_BAND_MM - 3000
const BLUE = '#225588'
const RED = '#883322'
const GREEN = '#338844'
const YELLOW = '#ccaa22'

const STORY: SurfaceRef = { kind: 'story-exterior', floorId: UPPER }
const STORY_BELOW: SurfaceRef = { kind: 'story-exterior', floorId: LOWER }
const BAY_WALLS = ['bay:bay-1:facet:0', 'bay:bay-1:facet:1', 'bay:bay-1:facet:2']

const FIRST = {
  x: 750,
  face: faceOf('upper-0', 'right'),
  outdoors: exteriorRegionRef('upper-0', 'right'),
  role: 'exteriorFace' as const,
}
const BACKWARD = {
  x: 2250,
  face: faceOf('upper-1', 'left'),
  outdoors: exteriorRegionRef('upper-1', 'left'),
  role: 'interiorFace' as const,
}

const painted = (entries: readonly (readonly [SurfaceRef, string])[]): Project['paint'] =>
  Object.fromEntries(
    entries.map(([ref, hex]) => [surfaceKey(ref), solidTreatment(colorFromHex(hex), 'matte')]),
  )

const FINISHES = painted([
  [FIRST.face, BLUE],
  [BACKWARD.face, RED],
  [faceOf('upper-1', 'right'), GREEN],
])

/** How the band and the wall face above it look, at both places along the two walls in line. */
function acrossTheJoint(paint?: Project['paint']) {
  const { root } = sceneOfHouse(houseUnder(TWO_WALLS_IN_LINE), { paint })
  return [FIRST, BACKWARD].map(({ x }) => ({
    band: lookOf(drawnAt(root, fromMinusY(x), IN_THE_BAND_MM).material),
    wall: lookOf(drawnAt(root, fromMinusY(x), ABOVE_THE_FLOOR_MM).material),
  }))
}

/** The name of the material that the room shell asks for in the band, at a place along the side. */
function bandMaterialName(x: number, paint?: Project['paint']): string {
  const graph = deriveSceneGraph(houseUnder(TWO_WALLS_IN_LINE))
  const room = upperRoomAt(graph, { x: 500, y: 500 })
  const group = buildRoomShell(room, new RecordingProvider(), paint)
  group.updateMatrixWorld(true)
  return drawnAt(group, fromMinusY(x), BELOW_THE_FLOOR_MM).material.name
}

describe('the material of the band', () => {
  it.each([FIRST, BACKWARD])(
    'is asked for with the role and surface of the wall face, at x $x',
    ({ x, outdoors, role }) => {
      expect(bandMaterialName(x)).toBe(materialNameOf(role, outdoors))
    },
  )

  it.each([FIRST, BACKWARD])(
    'is asked for with the story surface when the story has a cladding, at x $x',
    ({ x, role }) => {
      expect(bandMaterialName(x, painted([[STORY, BLUE]]))).toBe(materialNameOf(role, STORY))
    },
  )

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

describe('the pattern on the band', () => {
  it.each([FIRST, BACKWARD])('runs on from the wall face above, at x $x', ({ x, face }) => {
    const images = imageOn([face], new THREE.Texture())
    const { root } = sceneOfHouse(houseUnder(TWO_WALLS_IN_LINE), withPaintEntries(images))

    expectTheSamePattern(root, fromMinusY(x), {
      band: IN_THE_BAND_MM,
      wall: ABOVE_THE_FLOOR_MM,
    })
  })

  it.each(FACET_SIGHTS)('runs on from $facet of a bay', ({ sight }) => {
    const images = imageOn(
      BAY_WALLS.flatMap((wall) => [faceOf(wall, 'left'), faceOf(wall, 'right')]),
      new THREE.Texture(),
    )
    const { root } = sceneOfHouse(houseWithOriel(), withPaintEntries(images))

    expectTheSamePattern(root, sight, {
      band: IN_THE_ORIEL_BAND_MM,
      wall: ABOVE_THE_FLOOR_MM,
    })
  })
})

describe('a story cladding on the band', () => {
  const cladding = () => withPaintEntries(imageOn([STORY], new THREE.Texture()))

  it.each(SIDES_OF_ONE_ROOM)('runs on from the outdoor face of $wall', ({ sights }) => {
    const { root } = sceneOfHouse(houseUnder(ONE_ROOM), cladding())

    for (const sight of sights) {
      expectTheSamePattern(root, sight, { band: IN_THE_BAND_MM, wall: ABOVE_THE_FLOOR_MM })
    }
  })

  it.each(FACET_SIGHTS)('runs on from the outdoor face of $facet of a bay', ({ sight }) => {
    const { root } = sceneOfHouse(houseWithOriel(), cladding())

    expectTheSamePattern(root, sight, { band: IN_THE_ORIEL_BAND_MM, wall: ABOVE_THE_FLOOR_MM })
  })

  it.each([
    { clad: 'first', own: FIRST, colors: [YELLOW, GREEN] },
    { clad: 'backward', own: BACKWARD, colors: [GREEN, YELLOW] },
  ])('gives way to the own cladding of the $clad of two walls in line', ({ own, colors }) => {
    const drawn = acrossTheJoint({
      ...FINISHES,
      ...painted([
        [STORY, GREEN],
        [own.outdoors, YELLOW],
      ]),
    })

    expect(drawn.map(({ band }) => band.color)).toEqual(colors)
    for (const { band, wall } of drawn) expect(band).toEqual(wall)
  })

  it('does not come from the story below', () => {
    expect(acrossTheJoint(painted([[STORY_BELOW, GREEN]]))).toEqual(acrossTheJoint())
  })

  it('leaves a part of the band that stands under no wall as it was', () => {
    const lines: UpperLine[] = [[0, 0, 1500, 0], [1500, 0, 3000, 0, 400], ...ONE_ROOM.slice(1)]
    const ontoTheStep = { from: { x: 500, y: -150 }, to: { x: 1500, y: -150 } }
    const stepLook = (paint?: Project['paint']) => {
      const { root } = sceneOfHouse(houseUnder(lines), { paint })
      return lookOf(drawnAt(root, ontoTheStep, IN_THE_BAND_MM).material)
    }

    expect(stepLook(painted([[STORY, GREEN]]))).toEqual(stepLook())
  })
})

describe('the band in a view that is up to date', () => {
  const graph = deriveSceneGraph(houseUnder(ONE_ROOM))
  const sight = fromMinusY(1500)

  it.each([
    ['paint', { paint: painted([[FIRST.face, BLUE]]) }],
    ['image', withPaintEntries(imageOn([FIRST.face], new THREE.Texture()))],
    ['story cladding', { paint: painted([[STORY, BLUE]]) }],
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
