import {
  shift,
  startingFlightPlace,
  subtract,
  unit,
  woundStoredPorch,
  type Point,
  type Porch,
} from '../../../core'

/** The point on the deck edge where a new flight starts, or undefined when no open side has room. */
export function startingFlightPoint(porch: Porch): Point | undefined {
  const { outline } = woundStoredPorch(porch)
  const place = startingFlightPlace(porch)
  const index = outline.findIndex((edge) => edge.id === place?.edgeId)
  const edge = outline[index]
  const end = outline[(index + 1) % outline.length]
  return (
    place && edge && end && shift(edge.start, unit(subtract(end.start, edge.start)), place.position)
  )
}
