import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import {
  builtinCladdingPatterns,
  builtinPalettes,
  builtinSurfacePatterns,
  createEmptyProject,
  getEntry,
  motifUnitSize,
  patternTreatment,
  resolveSurfacePaint,
  pathEnd,
  pathStart,
  colorFromHex,
  solidTreatment,
  formatAssetReference,
  srgbToLinear,
  surfaceKey,
  surfaceRefsByRole,
  surfaceTint,
  tiledImageTreatment,
  treatmentForPattern,
  withinColorTolerance,
  type AssetReference,
  type Point,
  type SurfaceTreatment,
} from '../core'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import { HARNESS_TILED_IMAGE_TINT_HEX, resolveHarnessPaint } from './harness-paint'

// The gable-roof harness scene's one roof, and the south eave plane of it.
const GABLE_ROOF_ID = 'roof'
const EAVE_EDGE_ID = 'south'

function patternAsPicked(patternId: string): SurfaceTreatment {
  const pattern = getEntry(builtinSurfacePatterns, patternId)
  if (pattern === undefined) throw new Error(`missing builtin pattern ${patternId}`)
  return patternTreatment(patternId, motifUnitSize(pattern.motif), pattern.colors)
}

const floorKey = surfaceKey({ kind: 'floor', floorId: 'demo' })

const WALL_ID_PREFIX = 'wall:'

const centroid = (ring: readonly Point[]): Point => ({
  x: ring.reduce((sum, corner) => sum + corner.x, 0) / ring.length,
  y: ring.reduce((sum, corner) => sum + corner.y, 0) / ring.length,
})

// A wall face side is named from the wall's start-to-end direction: `left` is the +normal
// side, the left-hand normal (-dy, dx) of that direction in plan, and `right` is the other.
// The side that faces the room is the one whose normal points from the wall's midpoint
// toward the room centroid.
const roomFacingSide = (start: Point, end: Point, room: Point): 'left' | 'right' => {
  const leftNormal = { x: start.y - end.y, y: end.x - start.x }
  const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  const towardRoom = (room.x - midpoint.x) * leftNormal.x + (room.y - midpoint.y) * leftNormal.y
  return towardRoom > 0 ? 'left' : 'right'
}

describe('resolveHarnessPaint', () => {
  it('resolves an absent paint param to undefined so the harness stays unpainted', () => {
    expect(resolveHarnessPaint(null)).toBeUndefined()
  })

  it('resolves a non-hex, non-demo string to undefined', () => {
    expect(resolveHarnessPaint('nonsense')).toBeUndefined()
  })

  it('resolves a five-digit string to undefined because it is short of six hex digits', () => {
    expect(resolveHarnessPaint('12345')).toBeUndefined()
  })

  it('resolves a six-character string with a non-hex digit to undefined', () => {
    expect(resolveHarnessPaint('12345g')).toBeUndefined()
  })

  it('resolves a bare six-digit hex swatch to a single-entry floor paint store', () => {
    expect(resolveHarnessPaint('808080')).toEqual({
      [floorKey]: solidTreatment(colorFromHex('#808080'), 'matte'),
    })
  })

  it('resolves an upper-case hex swatch case-insensitively', () => {
    expect(resolveHarnessPaint('CC6633')?.[floorKey]).toEqual(
      solidTreatment(colorFromHex('#cc6633'), 'matte'),
    )
  })

  it('resolves demo to the five-surface demo paint store: the shell floor plus all four walls', () => {
    const store = resolveHarnessPaint('demo')

    expect(store).toBeDefined()
    expect(Object.keys(store ?? {})).toHaveLength(5)
    expect(store?.[floorKey]).toEqual(solidTreatment(colorFromHex('#cc6633'), 'matte'))

    for (const wallId of ['south', 'east', 'north', 'west']) {
      const wallKey = surfaceKey({ kind: 'wall-face', wallId, side: 'right' })
      expect(store?.[wallKey]).toEqual(solidTreatment(colorFromHex('#3f7f5f'), 'matte'))
    }
  })

  it('resolves finish-contrast to a semi-gloss floor and matte walls that share one base color', () => {
    const store = resolveHarnessPaint('finish-contrast')

    const floorTreatment = store?.[floorKey]
    if (floorTreatment?.kind !== 'solid') {
      throw new Error('expected the floor treatment to be a solid treatment')
    }
    expect(floorTreatment.finishId).toBe('semi-gloss')

    const shell = HARNESS_FIXTURES.shell
    const room = centroid(shell.rooms[0]?.polygon ?? [])

    for (const wall of shell.walls) {
      const wallId = wall.id.slice(WALL_ID_PREFIX.length)
      const side = roomFacingSide(pathStart(wall.path), pathEnd(wall.path), room)
      const wallKey = surfaceKey({ kind: 'wall-face', wallId, side })
      const wallTreatment: SurfaceTreatment | undefined = store?.[wallKey]
      if (wallTreatment?.kind !== 'solid') {
        throw new Error(`expected the ${wallId} wall treatment to be a solid treatment`)
      }
      expect(wallTreatment.finishId).toBe('matte')
      expect(wallTreatment.color.srgbHex).toBe(floorTreatment.color.srgbHex)
    }
  })

  it('paints the finish-contrast walls on the side that faces the room and leaves the exterior side unpainted', () => {
    const store = resolveHarnessPaint('finish-contrast')
    const shell = HARNESS_FIXTURES.shell
    const room = centroid(shell.rooms[0]?.polygon ?? [])
    expect(shell.walls).toHaveLength(4)

    for (const wall of shell.walls) {
      const wallId = wall.id.slice(WALL_ID_PREFIX.length)
      const interior = roomFacingSide(pathStart(wall.path), pathEnd(wall.path), room)
      const exterior = interior === 'left' ? 'right' : 'left'

      const interiorTreatment = store?.[surfaceKey({ kind: 'wall-face', wallId, side: interior })]
      expect(interiorTreatment?.kind, `${wallId} wall interior (${interior})`).toBe('solid')
      expect(interiorTreatment?.kind === 'solid' && interiorTreatment.finishId).toBe('matte')
      expect(store?.[surfaceKey({ kind: 'wall-face', wallId, side: exterior })]).toBeUndefined()
    }
  })

  it('resolves daylight-white to a matte #ededed on the exterior side of the four walls and nothing else', () => {
    const store = resolveHarnessPaint('daylight-white')

    expect(Object.keys(store ?? {})).toHaveLength(4)
    for (const wallId of ['south', 'east', 'north', 'west']) {
      const wallKey = surfaceKey({ kind: 'wall-face', wallId, side: 'right' })
      expect(store?.[wallKey], `${wallId} wall exterior`).toEqual(
        solidTreatment(colorFromHex('#ededed'), 'matte'),
      )
    }
  })

  it('states the daylight-white wall color as a linear value of 0.85 within 0.005', () => {
    const channel = 0xed / 0xff

    expect(Math.abs(srgbToLinear(channel) - 0.85)).toBeLessThan(0.005)
  })

  it('resolves drafting-charcoal to a matte #33312e on the exterior side of the four walls and nothing else', () => {
    const store = resolveHarnessPaint('drafting-charcoal')

    expect(Object.keys(store ?? {})).toHaveLength(4)
    for (const wallId of ['south', 'east', 'north', 'west']) {
      const wallKey = surfaceKey({ kind: 'wall-face', wallId, side: 'right' })
      expect(store?.[wallKey], `${wallId} wall exterior`).toEqual(
        solidTreatment(colorFromHex('#33312e'), 'matte'),
      )
    }
  })

  it('paints drafting-charcoal in the Charcoal color of the built-in palettes', () => {
    const store = resolveHarnessPaint('drafting-charcoal')
    const southExterior = store?.[surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'right' })]
    const shippedCharcoal = Object.values(builtinPalettes.entries)
      .flatMap((palette) => palette.colors)
      .find((namedColor) => namedColor.name === 'Charcoal')

    expect(southExterior?.kind === 'solid' && southExterior.color).toEqual(shippedCharcoal?.color)
  })

  it('paints drafting-charcoal no lighter than any color in a built-in palette', () => {
    const store = resolveHarnessPaint('drafting-charcoal')
    const southExterior = store?.[surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'right' })]
    if (southExterior?.kind !== 'solid') {
      throw new Error('expected the south exterior treatment to be a solid treatment')
    }
    const darkestShippedLightness = Math.min(
      ...Object.values(builtinPalettes.entries).flatMap((palette) =>
        palette.colors.map((namedColor) => namedColor.color.oklab.L),
      ),
    )

    expect(southExterior.color.oklab.L).toBeLessThanOrEqual(darkestShippedLightness)
  })
})

describe('resolveHarnessPaint with an exterior color', () => {
  it('resolves exterior and a six-digit hex to a matte of that color on the exterior side of the four walls', () => {
    const store = resolveHarnessPaint('exterior:A8553C')

    expect(Object.keys(store ?? {})).toHaveLength(4)
    for (const wallId of ['south', 'east', 'north', 'west']) {
      const wallKey = surfaceKey({ kind: 'wall-face', wallId, side: 'right' })
      expect(store?.[wallKey], `${wallId} wall exterior`).toEqual(
        solidTreatment(colorFromHex('#a8553c'), 'matte'),
      )
    }
  })

  it('resolves exterior with a malformed hex to undefined', () => {
    expect(resolveHarnessPaint('exterior:a8553')).toBeUndefined()
    expect(resolveHarnessPaint('exterior:')).toBeUndefined()
  })
})

const BRICK: AssetReference = { scope: 'pack:sample-pack@1.0.0', contentHash: 'a'.repeat(64) }
const PLANK: AssetReference = { scope: 'pack:sample-pack@1.0.0', contentHash: 'b'.repeat(64) }

const harnessTiledImage = (texture: AssetReference): SurfaceTreatment =>
  tiledImageTreatment(texture, { tint: colorFromHex(HARNESS_TILED_IMAGE_TINT_HEX) })

const shellKeysOf = (role: 'exterior' | 'floor' | 'ceiling'): string[] =>
  surfaceRefsByRole(HARNESS_FIXTURES.shell)[role].map(surfaceKey)

describe('resolveHarnessPaint with tiled-image entries', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('the harness paints the outward faces from the exterior entry', () => {
    const store = resolveHarnessPaint(`tiled-image:exterior:${formatAssetReference(BRICK)}`)

    const exteriorKeys = shellKeysOf('exterior')
    expect(exteriorKeys).toHaveLength(4)
    expect(store).toEqual(
      Object.fromEntries(exteriorKeys.map((key) => [key, harnessTiledImage(BRICK)])),
    )
  })

  it('the harness paints the floor and the ceiling', () => {
    const entries = `floor:${formatAssetReference(BRICK)},ceiling:${formatAssetReference(PLANK)}`

    const store = resolveHarnessPaint(`tiled-image:${entries}`)

    expect(store).toEqual({
      ...Object.fromEntries(shellKeysOf('floor').map((key) => [key, harnessTiledImage(BRICK)])),
      ...Object.fromEntries(shellKeysOf('ceiling').map((key) => [key, harnessTiledImage(PLANK)])),
    })
  })

  it('the harness tint stands apart from the neutral tint of a surface with no treatment', () => {
    const tint = colorFromHex(HARNESS_TILED_IMAGE_TINT_HEX)

    expect(withinColorTolerance(tint, surfaceTint(undefined))).toBe(false)
  })

  it('an empty tiled-image value and one with only a malformed entry give no paint', () => {
    expect(resolveHarnessPaint('tiled-image:')).toBeUndefined()
    expect(resolveHarnessPaint('tiled-image:exterior')).toBeUndefined()
  })

  it('an unknown paint value still gives no paint', () => {
    expect(resolveHarnessPaint('tiled-images')).toBeUndefined()
    expect(resolveHarnessPaint(`brick:floor:${formatAssetReference(BRICK)}`)).toBeUndefined()
  })
})

describe('resolveHarnessPaint for roof finishes', () => {
  it('resolves roof-finishes to wood shingles on the whole gable roof and slate on its south eave plane', () => {
    const store = resolveHarnessPaint('roof-finishes')
    const project = {
      ...createEmptyProject({
        name: 'Roof finishes',
        units: 'metric',
        period: 'victorian',
        appVersion: 'harness',
      }),
      paint: store,
    }

    expect(Object.keys(store ?? {})).toHaveLength(2)
    expect(resolveSurfacePaint(project, { kind: 'roof-plane', roofId: GABLE_ROOF_ID })).toEqual(
      patternAsPicked('wood-shingles'),
    )
    expect(
      resolveSurfacePaint(project, {
        kind: 'roof-plane',
        roofId: GABLE_ROOF_ID,
        edgeId: EAVE_EDGE_ID,
      }),
    ).toEqual(patternAsPicked('slate'))
  })
})

describe('resolveHarnessPaint for the story joint scenes', () => {
  it('paints the ground-floor ceiling only', () => {
    expect(resolveHarnessPaint('story-joint')).toEqual({
      [surfaceKey({ kind: 'ceiling', floorId: 'ground' })]: solidTreatment(
        colorFromHex('#cc6633'),
        'matte',
      ),
    })
  })
})

function inCladding(patternId: string): SurfaceTreatment {
  const pattern = getEntry(builtinCladdingPatterns, patternId)
  if (pattern === undefined) throw new Error(`missing builtin cladding ${patternId}`)
  return treatmentForPattern(pattern)
}

describe('resolveHarnessPaint for the house in brick below and clapboard above', () => {
  it('clads the ground story in brick and the upper one in clapboard, and paints nothing else', () => {
    expect(resolveHarnessPaint('masonry-openings')).toEqual({
      [surfaceKey({ kind: 'story-exterior', floorId: 'ground' })]: inCladding('brick-running-bond'),
      [surfaceKey({ kind: 'story-exterior', floorId: 'upper' })]: inCladding('clapboard'),
    })
  })
})
