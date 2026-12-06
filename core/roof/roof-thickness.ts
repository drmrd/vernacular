/** The vertical depth of a roof at its eave line, from its top surface down to the soffit, in millimeters. */
export const DEFAULT_ROOF_THICKNESS_MM = 200

/** A placeholder until a layered roof assembly replaces it (ADR-0237). */
export function roofThickness(): number {
  return DEFAULT_ROOF_THICKNESS_MM
}
