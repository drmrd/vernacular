import type { RoofBody } from './roof-body'
import { roofThickness } from './roof-thickness'

/** The height of the roof's top surface along an eave line, the overhang out from the plate. */
export function eaveLineHeight(body: RoofBody): number {
  return body.plateHeight - body.roof.pitch * body.roof.overhang
}

/** The height of the soffits of a roof body, the roof thickness below its eave line. */
export function soffitHeight(body: RoofBody): number {
  return eaveLineHeight(body) - roofThickness()
}
