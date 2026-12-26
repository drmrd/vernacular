import { describe, expect, it } from 'vitest'
import { colorFromHex, type Color } from '../color/color'
import { FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import {
  patternTreatment,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type SurfaceTreatment,
} from './paint'
import { ruleBreaksOf } from './rule-breaks-of'
import { storedProject } from './stored-break-test-support'
import type { Project } from './types'

const TEXTURE = { scope: 'user', contentHash: 'c' } as const
const SOUND = colorFromHex('#c8a070')

const storedAs = (srgbHex: string): Color => ({ ...SOUND, srgbHex })
const UNREADABLE = storedAs('tan')

const FLOOR_KEY = surfaceKey({ kind: 'floor', floorId: FIXTURE_IDS.groundFloor })
const CEILING_KEY = surfaceKey({ kind: 'ceiling', floorId: FIXTURE_IDS.groundFloor })

const ONE_BREAK = {
  rule: 'paint/readable-color',
  message: 'The finish has a color that cannot be read',
  elements: [],
}

/** The break list of the schema fixture with `paint` as its whole paint map. */
function breaksWithPaint(paint: Record<string, SurfaceTreatment> | undefined) {
  return ruleBreaksOf(storedProject((project) => void (project.paint = paint)))
}

describe('the finish colors that a stored project cannot show', () => {
  it.each([
    ['a solid finish', solidTreatment(UNREADABLE, 'matte')],
    ['a pattern with one bad color of two', patternTreatment('plank', 150, [SOUND, UNREADABLE])],
    ['a pattern with two bad colors', patternTreatment('plank', 150, [UNREADABLE, UNREADABLE])],
    ['a tiled image with a bad tint', tiledImageTreatment(TEXTURE, { tint: storedAs('') })],
  ])('are one break for %s', (_finish, treatment) => {
    expect(breaksWithPaint({ [FLOOR_KEY]: treatment })).toEqual([ONE_BREAK])
  })

  it('are one break for each surface', () => {
    const paint = {
      [FLOOR_KEY]: solidTreatment(UNREADABLE, 'matte'),
      [CEILING_KEY]: solidTreatment(storedAs('#c8a070ff'), 'matte'),
    }

    expect(breaksWithPaint(paint)).toEqual([ONE_BREAK, ONE_BREAK])
  })

  it('are no break for colors that can be read, with or without a hash', () => {
    const paint = {
      [FLOOR_KEY]: solidTreatment(SOUND, 'matte'),
      [CEILING_KEY]: patternTreatment('plank', 150, [storedAs('c8a070'), storedAs('#abc')]),
    }

    expect(breaksWithPaint(paint)).toEqual([])
  })

  it('are no break for a project with no paint', () => {
    expect(breaksWithPaint(undefined)).toEqual([])
  })

  it('are no break for a color of a project palette, which no finish shows', () => {
    const inPalettes = (project: Project) => {
      const palettes = project.palettes ?? []
      expect(palettes).not.toEqual([])
      for (const palette of palettes) palette.colors = [{ name: 'Tan', color: UNREADABLE }]
    }

    expect(ruleBreaksOf(storedProject(inPalettes))).toEqual([])
  })
})
