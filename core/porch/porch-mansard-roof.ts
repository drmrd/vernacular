import type { PorchRoof } from '../model/porch'
import type { PeriodId } from '../model/types'
import { porchPresetFor } from '../registries/porch-presets'
import { twoPlaneRoofPresetFor } from '../registries/two-plane-roof-presets'
import { PORCH_BEAM_DEPTH_MM } from './porch-dimensions'
import { DEFAULT_PORCH_ROOF } from './porch-parameters'

/** The height of the break of a porch mansard above its plate: a porch is too shallow for a story's. */
export const PORCH_MANSARD_BREAK_HEIGHT_MM = 600

const OVERHANG_STEP_MM = 10

/**
 * The starting mansard of a porch (ADR-0290 decision 7): the pitches of the period's mansard, the
 * porch break height, and an overhang that keeps the eave within the depth of the beam.
 */
export function porchMansardRoof(period: PeriodId, current: PorchRoof): PorchRoof {
  const { pitch, profile } = twoPlaneRoofPresetFor(period, 'mansard')
  const overhangWithinBeam =
    Math.floor(PORCH_BEAM_DEPTH_MM / pitch / OVERHANG_STEP_MM) * OVERHANG_STEP_MM
  return {
    pitch,
    overhang: Math.min(current.overhang, overhangWithinBeam),
    profile: {
      breaks: profile.breaks.map(({ pitchAbove }) => ({
        height: PORCH_MANSARD_BREAK_HEIGHT_MM,
        pitchAbove,
      })),
    },
  }
}

/** The starting plain roof of a porch of the period, with no profile. */
export function porchPlainRoof(period: PeriodId): PorchRoof {
  const presetRoof = porchPresetFor(period).roof
  if (presetRoof === undefined) return DEFAULT_PORCH_ROOF
  return { pitch: presetRoof.pitch, overhang: presetRoof.overhang }
}
