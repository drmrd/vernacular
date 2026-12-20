import { describe, expect, it } from 'vitest'
import { checkedRoof } from '../roof/roof-rules'
import { GABLE_KINDS, HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { builtinPeriods } from './periods'
import {
  TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION,
  builtinTwoPlaneRoofPresets,
  twoPlaneRoofPresetFor,
} from '../index'

type Shape = 'mansard' | 'gambrel'
type Row = { pitch: number; breakHeight: number; pitchAbove: number }

const COLONIAL_MANSARD: Row = { pitch: 2.5, breakHeight: 2100, pitchAbove: 0.33 }
const COLONIAL_GAMBREL: Row = { pitch: 1.5, breakHeight: 1500, pitchAbove: 0.6 }
const HEAVY_MANSARD: Row = { pitch: 3, breakHeight: 2400, pitchAbove: 0.25 }
const STEEP_GAMBREL: Row = { pitch: 1.75, breakHeight: 2100, pitchAbove: 0.5 }
const POSTWAR_MANSARD: Row = { pitch: 2, breakHeight: 1800, pitchAbove: 0.25 }
const POSTWAR_GAMBREL: Row = { pitch: 1.5, breakHeight: 1800, pitchAbove: 0.5 }

const FIRST_GUESSES: [string, Shape, Row][] = [
  ...['colonial', 'early-republic', 'antebellum'].flatMap((period): [string, Shape, Row][] => [
    [period, 'mansard', COLONIAL_MANSARD],
    [period, 'gambrel', COLONIAL_GAMBREL],
  ]),
  ['victorian', 'mansard', { pitch: 3, breakHeight: 2400, pitchAbove: 0 }],
  ['victorian', 'gambrel', STEEP_GAMBREL],
  ['edwardian', 'mansard', HEAVY_MANSARD],
  ['edwardian', 'gambrel', STEEP_GAMBREL],
  ['interwar', 'mansard', COLONIAL_MANSARD],
  ['interwar', 'gambrel', { pitch: 2, breakHeight: 2400, pitchAbove: 0.5 }],
  ...['postwar', 'contemporary', 'unknown'].flatMap((period): [string, Shape, Row][] => [
    [period, 'mansard', POSTWAR_MANSARD],
    [period, 'gambrel', POSTWAR_GAMBREL],
  ]),
]

describe('two-plane roof presets', () => {
  it.each(FIRST_GUESSES)(
    'starts a %s %s at its pitch, with one break at its height and pitch above',
    (period, shape, expected) => {
      const preset = twoPlaneRoofPresetFor(period, shape)

      expect(preset.pitch).toBe(expected.pitch)
      expect(preset.profile).toStrictEqual({
        breaks: [{ height: expected.breakHeight, pitchAbove: expected.pitchAbove }],
      })
    },
  )

  it('starts only the Victorian mansard with a flat deck', () => {
    const decked = FIRST_GUESSES.filter(([period, shape]) => {
      const [only] = twoPlaneRoofPresetFor(period, shape).profile.breaks
      return only?.pitchAbove === 0
    }).map(([period, shape]) => `${period} ${shape}`)

    expect(decked).toStrictEqual(['victorian mansard'])
  })

  it('has an entry for every period of the period registry', () => {
    expect(Object.keys(builtinTwoPlaneRoofPresets.entries).sort()).toEqual(
      Object.keys(builtinPeriods.entries).sort(),
    )
    expect(builtinTwoPlaneRoofPresets.version).toBe(TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION)
    expect(TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION).toBe(1)
  })

  it.each(['mansard', 'gambrel'] as const)(
    'gives an id that is in no registry the %s values of the unknown period',
    (shape) => {
      expect(twoPlaneRoofPresetFor('not-a-period', shape)).toEqual(
        twoPlaneRoofPresetFor('unknown', shape),
      )
    },
  )

  it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__'])(
    'gives the inherited object member %s the values of the unknown period',
    (id) => {
      expect(twoPlaneRoofPresetFor(id, 'mansard')).toEqual(
        twoPlaneRoofPresetFor('unknown', 'mansard'),
      )
      expect(twoPlaneRoofPresetFor(id, 'gambrel')).toEqual(
        twoPlaneRoofPresetFor('unknown', 'gambrel'),
      )
    },
  )

  it('keeps every preset within the rules of a roof, on the edges of its shape', () => {
    for (const id of Object.keys(builtinPeriods.entries)) {
      const mansard = twoPlaneRoofPresetFor(id, 'mansard')
      const gambrel = twoPlaneRoofPresetFor(id, 'gambrel')

      expect(() => checkedRoof(sampleRoof(HIP_KINDS, mansard))).not.toThrow()
      expect(() => checkedRoof(sampleRoof(GABLE_KINDS, gambrel))).not.toThrow()
    }
  })
})
