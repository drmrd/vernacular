// No production caller since the slider went; it stays until a test-first cycle retires its tests.
/** The supported color-temperature band (design specification 6.7). */
export const MIN_COLOR_TEMPERATURE_K = 2700
export const MAX_COLOR_TEMPERATURE_K = 6500

/** Formats a color temperature in kelvin as a readable value string with its unit, e.g. `'6500 K'`. */
export function formatColorTemperature(kelvin: number): string {
  return `${kelvin} K`
}

const COLOR_TEMPERATURE_MIDPOINT_K = (MIN_COLOR_TEMPERATURE_K + MAX_COLOR_TEMPERATURE_K) / 2

/** Describes a color temperature in kelvin as `'warm'` (low end) or `'cool'` (high end). */
export function colorTemperatureLabel(kelvin: number): 'warm' | 'cool' {
  return kelvin < COLOR_TEMPERATURE_MIDPOINT_K ? 'warm' : 'cool'
}
