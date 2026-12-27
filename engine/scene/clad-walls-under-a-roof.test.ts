import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  createOpening,
  exteriorRegionRef,
  patternTreatment,
  surfaceKey,
  type Floor,
  type SurfaceRef,
} from '../../core'
import { houseFloor, southBay } from '../../core/bay/bay-house-test-support'
import { boxRoof, type BoxRoofOptions } from '../../core/commands/testing/box-roof'

import {
  STORY,
  cladWalls,
  clicked,
  northward,
  paintOn,
  seen,
  southward,
  westward,
  type Look,
} from './outdoor-wall-faces-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'

/** The walls of the house are 2700 high and 150 thick, with the center line of the south one on y = 0. */
const HALF_WALL_MM = 75
const EAST_MM = 8000
const PITCH = 0.5
const PLATE_MM = 2500
/** The roof meets the plate on the center line, so it is lower over the outer face of a wall. */
const OUTER_TOP_MM = PLATE_MM - HALF_WALL_MM * PITCH
const INNER_TOP_MM = PLATE_MM + HALF_WALL_MM * PITCH
/** A look this far under or over an edge is clear of it. */
const CLEAR_MM = 5

const roofOver = (options: BoxRoofOptions = {}) => ({
  ...boxRoof('roof', { widthMm: EAST_MM, depthMm: 6000, pitch: PITCH, ...options }),
  plateHeight: PLATE_MM,
})

/** A roof that rises along the east wall from both of its ends. */
function gableRoof() {
  const roof = roofOver()
  const rakes = ['roof-east', 'roof-west']
  const outline = roof.outline.map((edge) =>
    rakes.includes(edge.id) ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, outline }
}

const WINDOW = createOpening({
  type: 'double-hung-window',
  hostWallId: 'south',
  position: 4000,
  width: 1000,
  height: 1200,
  sillHeight: 900,
})

const side = (wallId: string, name: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side: name,
})
const outdoors = (ref: SurfaceRef) => materialNameOf('exteriorFace', ref)

const PLAIN_AND_WITH_A_WINDOW = [
  { wall: 'with no opening', openings: [] },
  { wall: 'with a window', openings: [WINDOW] },
]

describe.each(PLAIN_AND_WITH_A_WINDOW)('a clad wall $wall under an eave', ({ openings }) => {
  const floor = houseFloor([], { openings, roofs: [roofOver()] })
  const outside = northward(4000, -HALF_WALL_MM, OUTER_TOP_MM - CLEAR_MM)
  const inside = southward(4000, HALF_WALL_MM, INNER_TOP_MM - CLEAR_MM)

  it('draws the story cladding up to the cut on its outer face', () => {
    const group = cladWalls(floor, { paint: paintOn(STORY) })

    expect(seen(group, outside).material).toBe(outdoors(STORY))
    const over = { ...outside, height: OUTER_TOP_MM + CLEAR_MM }
    expect(seen(group, over).material).not.toBe(outdoors(STORY))
  })

  it('draws the cladding of the wall over that of the story up to the cut', () => {
    const own = exteriorRegionRef('south', 'right')
    const group = cladWalls(floor, { paint: paintOn(STORY, own) })

    expect(seen(group, outside).material).toBe(outdoors(own))
    expect(clicked(group, outside).surface).toEqual(own)
  })

  it('keeps the finish of the room on its inner face up to the higher cut there', () => {
    const room = side('south', 'left')
    const group = cladWalls(floor, { paint: paintOn(STORY, room) })

    expect(seen(group, inside).material).toBe(materialNameOf('interiorFace', room))
    expect(clicked(group, inside).surface).toEqual(room)
  })
})

/** Lays one brick pattern, turned a little, on the outdoor faces and on the faces of the room. */
const PLACEMENT = {
  tileSize: { width: 500, height: 250 },
  rotationDeg: 30,
  floorElevation: 0,
}

function patternedWalls(floor: Floor): THREE.Group {
  const pattern = patternTreatment('running-bond', 200, [colorFromHex('#8e4a3a')])
  const paint = { [surfaceKey(STORY)]: pattern }
  return cladWalls(floor, { paint, materials: new RecordingProvider(() => PLACEMENT) })
}

const HEIGHTS_MM = [100, 850, 1700, 2150, 2390, OUTER_TOP_MM - CLEAR_MM]
/** A look through the window of the south wall meets no face of that wall. */
const isThroughTheWindow = (place: number, height: number) =>
  Math.abs(place - WINDOW.position) < WINDOW.width / 2 &&
  height > WINDOW.sillHeight &&
  height < WINDOW.sillHeight + WINDOW.height

const looksAt = (places: readonly number[], look: (place: number, height: number) => Look) =>
  places.flatMap((place) =>
    HEIGHTS_MM.filter((height) => !isThroughTheWindow(place, height)).map((height) =>
      look(place, height),
    ),
  )

/** Points on both sides of the window, over it, and under it. */
const SOUTH_PLACES = [300, 3300, 4000, 4700, 7700]
const EAST_PLACES = [300, 1500, 3000, 4500, 5700]
const onTheWestwardFace = (y: number, height: number): Look => ({
  ...westward(EAST_MM + HALF_WALL_MM, y),
  height,
})

const PATTERNED_FACES = [
  {
    face: 'the outer face under an eave',
    roof: roofOver(),
    looks: looksAt(SOUTH_PLACES, (x, height) => northward(x, -HALF_WALL_MM, height)),
  },
  {
    face: 'the room face under an eave',
    roof: roofOver(),
    looks: looksAt(SOUTH_PLACES, (x, height) => southward(x, HALF_WALL_MM, height)),
  },
  {
    face: 'the outer face under a rake',
    roof: gableRoof(),
    looks: looksAt(EAST_PLACES, onTheWestwardFace),
  },
]

describe('a pattern on a wall that a roof cuts', () => {
  it.each(PATTERNED_FACES)(
    'has on $face the coordinates that it has on the uncut wall',
    ({ roof, looks }) => {
      const cut = patternedWalls(houseFloor([], { openings: [WINDOW], roofs: [roof] }))
      const uncut = patternedWalls(houseFloor([], { openings: [WINDOW] }))

      for (const look of looks) {
        const [here, there] = [seen(cut, look), seen(uncut, look)]
        const place = `${look.from.x}, ${look.from.y} at ${look.height}`
        expect(here.material, place).toBe(there.material)
        expect(here.uv!.distanceTo(there.uv!), place).toBeLessThan(1e-3)
      }
    },
  )
})

/** Wide enough eaves that the roof of the house covers the whole bay, whose front is at y = -600. */
const OVER_THE_BAY = roofOver({ overhang: 900 })
const FRONT_FACE_Y = -675
const FRONT_TOP_MM = PLATE_MM + FRONT_FACE_Y * PITCH
const facet = (index: number) => `bay:bay-1:facet:${index}`

/** Square onto the slanted west facet, whose center line runs from (2800, 0) to (3400, -600). */
function ontoTheWestFacet(): Look {
  const back = 400 * Math.SQRT1_2
  const outer = HALF_WALL_MM * Math.SQRT1_2
  const middle = { x: 3100, y: -300 }
  const top = PLATE_MM + (middle.y - outer) * PITCH
  return {
    from: { x: middle.x - back, y: middle.y - back },
    toward: { x: Math.SQRT1_2, y: Math.SQRT1_2 },
    height: top - CLEAR_MM,
  }
}

describe('the facets of a bay under the eave of the house', () => {
  const floor = houseFloor([southBay()], { roofs: [OVER_THE_BAY] })
  const ontoTheFront = northward(4000, FRONT_FACE_Y, FRONT_TOP_MM - CLEAR_MM)

  it('each draw their own cladding, or that of the story, up to the cut', () => {
    const own = exteriorRegionRef(facet(1), 'right')
    const group = cladWalls(floor, { paint: paintOn(STORY, own) })

    expect(seen(group, ontoTheFront).material).toBe(outdoors(own))
    expect(clicked(group, ontoTheFront).surface).toEqual(own)
    expect(seen(group, ontoTheWestFacet()).material).toBe(outdoors(STORY))
    expect(clicked(group, ontoTheWestFacet()).surface).toEqual(exteriorRegionRef(facet(0), 'right'))
  })

  it('end at the cut', () => {
    const group = cladWalls(floor, { paint: paintOn(STORY) })
    const over = { ...ontoTheFront, height: FRONT_TOP_MM + CLEAR_MM }

    expect(clicked(group, over).surface).not.toEqual(exteriorRegionRef(facet(1), 'right'))
  })
})
