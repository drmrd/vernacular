import {
  HOUSE_SOLID_NAMES,
  LENGTH_TOLERANCE_MM,
  settledFlight,
  solidMetByFlight,
  type Porch,
  type PorchContext,
  type PorchSteps,
} from '../../../core'

/** Whether the flight stands at the place that a command for `asked` gives. */
export function standsWhereSettled(flight: PorchSteps, settled: PorchSteps | undefined): boolean {
  return (
    settled !== undefined && Math.abs(settled.position - flight.position) <= LENGTH_TOLERANCE_MM
  )
}

/**
 * "These steps run into a bay window. Move or remove them." for a flight in the way; else
 * "Moved to the nearest place clear of a bay window." while the flight stands where the command
 * put `asked`, the flight a field asked for last; else undefined.
 */
export function porchFlightNotice(
  flight: { readonly stored: PorchSteps; readonly asked?: PorchSteps | undefined },
  porch: Porch,
  context: PorchContext,
): string | undefined {
  const { stored, asked } = flight
  const solid = solidMetByFlight(porch, stored, context)
  if (solid !== undefined) {
    return `These steps run into ${HOUSE_SOLID_NAMES[solid.kind]}. Move or remove them.`
  }
  if (asked === undefined) return undefined
  const { flight: settled, met } = settledFlight(porch, asked, context)
  if (met === undefined || !standsWhereSettled(stored, settled)) return undefined
  return `Moved to the nearest place clear of ${HOUSE_SOLID_NAMES[met.kind]}.`
}
