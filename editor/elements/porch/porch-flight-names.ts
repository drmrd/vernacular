import { outlineEdgeFacing, woundStoredPorch, type Porch, type PorchSteps } from '../../../core'
import { namesBySide, type PartOnSide } from '../compass-side-names'

interface PlacedFlight extends PartOnSide {
  edgeIndex: number
  position: number
}

function placedFlights(
  { outline, steps }: Pick<Porch, 'outline' | 'steps'>,
  northBearing: number | undefined,
): PlacedFlight[] {
  return steps
    .flatMap((flight) => {
      const side = outlineEdgeFacing(outline, flight.edgeId, northBearing)
      if (side === undefined) return []
      const edgeIndex = outline.findIndex((edge) => edge.id === flight.edgeId)
      return [{ id: flight.id, side, edgeIndex, position: flight.position }]
    })
    .sort((a, b) => a.edgeIndex - b.edgeIndex || a.position - b.position)
}

/** The name of each flight, by flight id: "South steps", or "South steps 2" on a shared side. */
export function porchFlightNames(
  porch: Pick<Porch, 'outline' | 'steps'>,
  northBearing?: number,
): ReadonlyMap<string, string> {
  return namesBySide(placedFlights(porch, northBearing), 'steps')
}

/** The name a new flight would get beside the flights the porch holds. */
export function newFlightName(porch: Porch, flight: PorchSteps, northBearing?: number): string {
  const wound = woundStoredPorch(porch)
  const steps = [...wound.steps, flight]
  return porchFlightNames({ outline: wound.outline, steps }, northBearing).get(flight.id) ?? 'Steps'
}
