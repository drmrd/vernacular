import type { LinearRgb } from '../color/oklab'
import { sunColorAt, sunLevelAt } from './daylight-calibration'

/**
 * The light an outdoor scene needs: the direct sun tint in linear-light sRGB plus the
 * sun's level. The sun warms toward the horizon in `sunColor` while `sunLevel` carries the
 * clear-sky attenuation along the light's path, which is 0 at and below the horizon.
 */
export interface SkyLighting {
  /**
   * Direct sun tint at luminance 1, warmer near the horizon; the dimming lives in sunLevel, not
   * here.
   */
  sunColor: LinearRgb
  /**
   * Direct-sun level, 0 (extinguished below the horizon) to the calibrated sun scale (full sun
   * overhead).
   */
  sunLevel: number
}

/**
 * The cloud-cover fraction the solar path assumes when no weather is specified: a
 * clear sky. This is the absent-weather default, not a placeholder awaiting a future
 * weather layer; `EnvironmentState.cloudCover` and saved environment scenes carry the
 * real, user-set value.
 */
export const DEFAULT_CLOUD_COVER = 0

/**
 * Analytic clear-sky lighting model. `altitude` is the sun's height above the
 * horizon in radians (negative once it has set); `cloudCover` is a 0..1
 * fraction (0 clear, 1 fully overcast). The sun's color and level come from the
 * daylight calibration: the color is white-balanced at luminance 1, and the level
 * carries the dimming along the light's path through the air, gone at the
 * horizon and below it, and the cloud transmission.
 */
export function skyLighting(altitude: number, cloudCover: number): SkyLighting {
  return {
    sunColor: sunColorAt(altitude, cloudCover),
    sunLevel: sunLevelAt(altitude, cloudCover),
  }
}
