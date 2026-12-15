import type { Roof, RoofParameters } from '../../../core'

/** The four roof parameters of a roof. The plateHeight key is present only when the roof stores one. */
export function roofParametersOf(roof: Roof): RoofParameters {
  const { pitch, overhang, rakeOverhang, plateHeight } = roof
  const parameters: RoofParameters = { pitch, overhang, rakeOverhang }
  if (plateHeight !== undefined) parameters.plateHeight = plateHeight
  return parameters
}
