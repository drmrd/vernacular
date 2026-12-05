import { srgbToLinear } from '../color/oklab'

import type { Srgb } from '../color/oklab'

import type { ViewStyle } from './environment-state'

/**
 * The tone-mapping curve applied to the rendered image. `agx` is the AgX filmic
 * operator; `neutral` is Khronos PBR Neutral, which preserves base color.
 */
export type ToneMappingOperator = 'agx' | 'neutral'

/**
 * Chooses the tone-mapping operator for a view style. Daylight spans a
 * dynamic range wide enough that its highlights need the AgX filmic curve to roll off, so
 * daylight maps to `agx`; drafting keeps Khronos PBR Neutral, the hue-preserving operator
 * fixed for the color-managed renderer (ADR-0142).
 *
 * The color check overrides both styles with `neutral`. It reads paint hue against a
 * reference white, and a filmic curve skews hue as a surface brightens, so the
 * hue-preserving operator wins over the style whenever the check is on.
 */
export function toneMappingOperatorFor(style: ViewStyle, colorCheck: boolean): ToneMappingOperator {
  if (colorCheck) return 'neutral'
  return style === 'daylight' ? 'agx' : 'neutral'
}

/**
 * The light paper the drafting backdrop falls back to when its token reads empty or its value
 * cannot be read as a color. It mirrors `--color-canvas-drafting-backdrop` in tokens.css.
 */
export const DEFAULT_DRAFTING_BACKDROP = '#fbf7ef'

/** A scene-linear RGB color; a channel may exceed 1, as an HDR value before tone mapping. */
export type SceneLinearRgb = readonly [red: number, green: number, blue: number]

/*
 * The constants of the Khronos PBR Neutral operator as three.js implements it: compression starts
 * at 0.8 less the 0.04 toe offset, highlights desaturate by 0.15, and below a channel minimum of
 * 0.08 the offset follows x - 6.25x^2 instead of the flat 0.04.
 */
/* eslint-disable no-magic-numbers -- published Khronos PBR Neutral constants */
const NEUTRAL_START_COMPRESSION = 0.8 - 0.04
const NEUTRAL_DESATURATION = 0.15
const NEUTRAL_FLAT_OFFSET = 0.04
const NEUTRAL_TOE_SCALE = 6.25
/* eslint-enable no-magic-numbers */

/*
 * At a tone-mapped peak of 1 the inverse divides by zero (the operator maps every peak of 1 or more
 * to 1, so no finite pre-image exists). Capping at 0.999 gives a finite backdrop whose result is
 * 254.9 of 255, within half an 8-bit step of white.
 */
const NEUTRAL_LARGEST_INVERTIBLE_PEAK = 0.999

/**
 * The scene-linear color to draw as a backdrop so that, after Khronos PBR Neutral tone mapping at
 * an exposure of 1 and sRGB encoding, it shows as `display`. The renderer tone-maps the
 * background with the rest of the frame, so drawing the display color directly would darken it;
 * this inverts the operator, which lifts light colors above 1. A color the operator cannot show
 * comes back as a finite, non-negative approximation.
 */
export function preToneMapBackdropFor({ r, g, b }: Srgb): SceneLinearRgb {
  const [red, green, blue] = undoNeutralCompression([
    srgbToLinear(r),
    srgbToLinear(g),
    srgbToLinear(b),
  ])
  const offset = neutralOffsetFor(Math.min(red, green, blue))
  return [red + offset, green + offset, blue + offset]
}

/** Inverts the Neutral highlight compression and desaturation, given the tone-mapped channels. */
function undoNeutralCompression(display: SceneLinearRgb): SceneLinearRgb {
  const displayPeak = Math.max(...display)
  if (displayPeak < NEUTRAL_START_COMPRESSION) return display
  const cappedPeak = Math.min(displayPeak, NEUTRAL_LARGEST_INVERTIBLE_PEAK)
  const headroom = 1 - NEUTRAL_START_COMPRESSION
  const peak = (headroom * headroom) / (1 - cappedPeak) - headroom + NEUTRAL_START_COMPRESSION
  const desaturation = 1 - 1 / (NEUTRAL_DESATURATION * (peak - cappedPeak) + 1)
  const [red, green, blue] = display.map((channel) =>
    // Out-of-gamut colors invert to a negative channel; a backdrop cannot be negative, so clamp to 0.
    Math.max(0, ((channel - desaturation * cappedPeak) / (1 - desaturation)) * (peak / cappedPeak)),
  )
  return [red!, green!, blue!]
}

/**
 * The offset Neutral subtracted from every channel, given the smallest channel after it. A shifted
 * minimum of 0.04 or more came from the flat 0.04 offset; below that it came from the toe, where
 * x - 6.25x^2 left 6.25x^2. Clamping to 0.04 lets the toe formula give the flat offset too.
 */
function neutralOffsetFor(shiftedMinimum: number): number {
  const toeMinimum = Math.min(shiftedMinimum, NEUTRAL_FLAT_OFFSET)
  return Math.sqrt(toeMinimum / NEUTRAL_TOE_SCALE) - toeMinimum
}
