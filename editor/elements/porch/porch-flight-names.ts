import { outlineEdgeFacing, type Porch } from '../../../core'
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
