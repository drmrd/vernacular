import { outlineEdgeFacing, type CompassPoint, type Porch } from '../../../core'

interface PlacedFlight {
  id: string
  side: CompassPoint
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

/** The name of a part by the compass side it is on, for example "Northeast corner". */
export function namedBySide(side: CompassPoint, part: string): string {
  return `${side.charAt(0).toUpperCase()}${side.slice(1)} ${part}`
}

/** The name of each flight, by flight id: "South steps", or "South steps 2" on a shared side. */
export function porchFlightNames(
  porch: Pick<Porch, 'outline' | 'steps'>,
  northBearing?: number,
): ReadonlyMap<string, string> {
  const flights = placedFlights(porch, northBearing)
  const flightsOnSide = (side: CompassPoint) => flights.filter((flight) => flight.side === side)
  return new Map(
    flights.map((flight) => {
      const sharing = flightsOnSide(flight.side)
      const title = namedBySide(flight.side, 'steps')
      const number = sharing.indexOf(flight) + 1
      return [flight.id, sharing.length > 1 ? `${title} ${number}` : title]
    }),
  )
}
