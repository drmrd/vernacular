import { describe, expect, it } from 'vitest'

import type { OpeningSceneNode } from './scene-graph'
import type { Vector3 } from './vector3'
import { openingUnderReach } from './opening-reach'
import {
  REACH_MM,
  angledOpening,
  casedOpeningAtZ2000,
  doorAtZ2000,
  eyeFacingDoor,
  hungWindowAtZ2000,
  pocketDoorAtZ2000,
  towardDoor,
} from './opening-reach-test-support'

describe('openingUnderReach', () => {
  it('returns the opening the walker looks at within reach', () => {
    const door = doorAtZ2000('opening:front-door')

    const hit = openingUnderReach(eyeFacingDoor, towardDoor, [door], { reachMm: REACH_MM })

    expect(hit?.openingId).toBe('opening:front-door')
  })

  it('reports the primary part of a door it reaches', () => {
    const door = doorAtZ2000('opening:front-door')

    const hit = openingUnderReach(eyeFacingDoor, towardDoor, [door], { reachMm: REACH_MM })

    expect(hit?.openingId).toBe('opening:front-door')
    expect(hit?.part).toBe('primary')
  })

  it('excludes a cased opening even when it sits in reach directly ahead', () => {
    const casedOpening = casedOpeningAtZ2000('opening:cased-opening')

    const hit = openingUnderReach(eyeFacingDoor, towardDoor, [casedOpening], {
      reachMm: REACH_MM,
    })

    expect(hit).toBeNull()
  })

  it('returns an opening on an angled wall viewed along its true world normal', () => {
    const opening = angledOpening('opening:bay-window')
    // Plan north (+y) maps to world -Z, so the plan normal (-0.8, 0.6) becomes the
    // true world normal (-0.8, 0, -0.6) and the world along is (0.6, 0, -0.8). The
    // leaf center sits at world {x:0, y:1000, z:0}. Stand 1000mm out along the true
    // normal, offset 400mm along the leaf (inside its 450mm half-width), and look
    // straight back: the ray crosses the leaf rectangle 1000mm out, within reach.
    // With the old mirrored (+Z) frame the same ray points away from the leaf, so
    // it is missed.
    const eye: Vector3 = { x: -560, y: 1000, z: -920 }
    const towardLeaf: Vector3 = { x: 0.8, y: 0, z: 0.6 }

    const hit = openingUnderReach(eye, towardLeaf, [opening], { reachMm: REACH_MM })

    expect(hit?.openingId).toBe('opening:bay-window')
  })

  it('returns null when the walker looks away from the opening', () => {
    const door = doorAtZ2000('opening:front-door')

    const hit = openingUnderReach(eyeFacingDoor, { x: 0, y: 0, z: 1 }, [door], {
      reachMm: REACH_MM,
    })

    expect(hit).toBeNull()
  })

  it('returns null when the opening sits beyond the reach distance', () => {
    const door = doorAtZ2000('opening:front-door')
    // Stand 2000mm back, past the 1500mm reach, still aimed at the door.
    const farEye: Vector3 = { x: 1000, y: 1700, z: 0 }

    const hit = openingUnderReach(farEye, towardDoor, [door], { reachMm: REACH_MM })

    expect(hit).toBeNull()
  })

  it('returns null when the ray passes wide of the opening rectangle', () => {
    const door = doorAtZ2000('opening:front-door')
    // Aimed at the wall but 2000mm to the side of the 900mm-wide leaf.
    const offToTheSide: Vector3 = { x: 3000, y: 1700, z: -1000 }

    const hit = openingUnderReach(offToTheSide, towardDoor, [door], { reachMm: REACH_MM })

    expect(hit).toBeNull()
  })

  it('picks the nearer opening when two line up along the ray', () => {
    const near = doorAtZ2000('opening:near-door')
    const far: OpeningSceneNode = {
      ...doorAtZ2000('opening:far-door'),
      center: { x: 1000, y: 2400 },
    }

    const hit = openingUnderReach(eyeFacingDoor, towardDoor, [far, near], { reachMm: REACH_MM })

    expect(hit?.openingId).toBe('opening:near-door')
  })

  it('tests a hinge door at its swung-open position when openness is set', () => {
    const door = doorAtZ2000('opening:front-door')

    // SHUT, the leaf lies in the world plane z = -2000, its rectangle centered at
    // world {x:1000, y:1016, z:-2000}, face normal {0,0,1}.
    // A full quarter-turn swing pivots the leaf about the vertical axis through
    // the hinge jamb at world {x:550, y:0, z:-2000}. At openness 1 the leaf stands
    // in the world plane x = 550, centered at world {x:550, y:1016, z:-2450}, on the
    // positive side of the wall, spanning z in [-2900, -2000] and y in [0, 2032].
    const eye: Vector3 = { x: -500, y: 1700, z: -2450 }
    const dir: Vector3 = { x: 1, y: 0, z: 0 }
    // This ray crosses the OPEN leaf plane (x=550) at distance 1050mm (within the
    // 1500mm reach) inside the leaf rectangle, but runs exactly parallel to the
    // shut aperture plane (z=-2000), so the shut leaf is missed.

    expect(openingUnderReach(eye, dir, [door], { reachMm: REACH_MM })).toBeNull()

    expect(
      openingUnderReach(eye, dir, [door], {
        openness: new Map([['opening:front-door', { primary: 1 }]]),
        reachMm: REACH_MM,
      })?.openingId,
    ).toBe('opening:front-door')
  })

  it('tests a pocket door at its slid-open position when openness is set', () => {
    const door = pocketDoorAtZ2000('opening:pocket-door')

    // SHUT, the leaf lies in the world plane z = -2000, its rectangle centered at
    // world {x:1000, y:1016, z:-2000}, face normal {0,0,1}, spanning x in [550, 1450].
    // Sliding open travels one leaf-width (900mm) along the wall (+along, +world x).
    // At openness 1 the leaf still lies in the world plane z = -2000, centered at
    // world {x:1900, y:1016, z:-2000}, face normal {0,0,1}, spanning x in [1450, 2350].
    const eye: Vector3 = { x: 1900, y: 1700, z: -1000 }
    const dir: Vector3 = { x: 0, y: 0, z: -1 }
    // This ray crosses z = -2000 at distance 1000mm (within the 1500mm reach) at
    // x = 1900: inside the slid leaf's [1450, 2350] span, but 900mm past the shut
    // leaf's [550, 1450] span, so the shut leaf is missed.

    expect(openingUnderReach(eye, dir, [door], { reachMm: REACH_MM })).toBeNull()

    expect(
      openingUnderReach(eye, dir, [door], {
        openness: new Map([['opening:pocket-door', { primary: 1 }]]),
        reachMm: REACH_MM,
      })?.openingId,
    ).toBe('opening:pocket-door')
  })

  describe('a double-hung window', () => {
    const fullyOpen = new Map([['opening:hung-window', { lower: 1 }]])

    it('is reached through the open lower part of its frame', () => {
      const window = hungWindowAtZ2000('opening:hung-window')
      const eye: Vector3 = { x: 1000, y: 1100, z: -1000 }

      const hit = openingUnderReach(eye, towardDoor, [window], {
        openness: fullyOpen,
        reachMm: REACH_MM,
      })

      expect(hit?.openingId).toBe('opening:hung-window')
    })

    it('reports the lower sash of a hung window it reaches low', () => {
      const window = hungWindowAtZ2000('opening:hung-window')
      const eye: Vector3 = { x: 1000, y: 1100, z: -1000 }

      const hit = openingUnderReach(eye, towardDoor, [window], { reachMm: REACH_MM })

      expect(hit?.openingId).toBe('opening:hung-window')
      expect(hit?.part).toBe('lower')
    })

    it('is not reached by looking at the wall above its head when it is open', () => {
      const window = hungWindowAtZ2000('opening:hung-window')
      const eye: Vector3 = { x: 1000, y: 2400, z: -1000 }

      const hit = openingUnderReach(eye, towardDoor, [window], {
        openness: fullyOpen,
        reachMm: REACH_MM,
      })

      expect(hit).toBeNull()
    })

    it('is reached through the same lower part of its frame when it is shut', () => {
      const window = hungWindowAtZ2000('opening:hung-window')
      const eye: Vector3 = { x: 1000, y: 1100, z: -1000 }

      const hit = openingUnderReach(eye, towardDoor, [window], { reachMm: REACH_MM })

      expect(hit?.openingId).toBe('opening:hung-window')
    })
  })
})

describe('openingUnderReach with several openings on the ray', () => {
  it('picks the nearer opening when two line up along the ray, listed nearest first', () => {
    const near = doorAtZ2000('opening:near-door')
    const far: OpeningSceneNode = {
      ...doorAtZ2000('opening:far-door'),
      center: { x: 1000, y: 2400 },
    }

    const hit = openingUnderReach(eyeFacingDoor, towardDoor, [near, far], { reachMm: REACH_MM })

    expect(hit?.openingId).toBe('opening:near-door')
  })

  it('picks a swung door leaf over a shut opening farther along the same ray', () => {
    const swung = doorAtZ2000('opening:swung-door')
    // A shut door on a wall that runs along world Z at x = 1000, across the same ray.
    const shutBeyond: OpeningSceneNode = {
      ...doorAtZ2000('opening:shut-door'),
      center: { x: 1000, y: 2450 },
      along: { x: 0, y: 1 },
      normal: { x: 1, y: 0 },
    }
    // The swung leaf stands in the plane x = 550 (see the swung-open case below), 750mm
    // ahead of this eye; the shut leaf lies in the plane x = 1000, 1200mm ahead.
    const eye: Vector3 = { x: -200, y: 1700, z: -2450 }
    const dir: Vector3 = { x: 1, y: 0, z: 0 }

    const hit = openingUnderReach(eye, dir, [shutBeyond, swung], {
      openness: new Map([['opening:swung-door', { primary: 1 }]]),
      reachMm: REACH_MM,
    })

    expect(hit?.openingId).toBe('opening:swung-door')
  })
})
