import type { Roof, RoofEdgeKind } from '../model/roof'
import { endsJoiningAnotherRoof, roofEndsOnFloor } from './ends-joining-another-roof'
import { roofOfCorners, sampleFloor } from './joined-roof-samples-test-support'
import { edgeKindsForForm } from './roof-form'
import { rotated, withKinds } from './roof-form-test-support'
import { rectangle, SAMPLE_PLATE_HEIGHT_MM } from './roof-samples-test-support'

/** Each roof of a floor, by id, with its joined sides. */
export type JoinedSides = [roofId: string, sides: string[]][]

const SIXTHS_OF_A_HALF_TURN = 6
const THIRTY_DEGREES_RAD = Math.PI / SIXTHS_OF_A_HALF_TURN

/** A hip over the rectangle, its sides south, east, north, and west. */
export function hip(
  id: string,
  [west, south, east, north]: [number, number, number, number],
): Roof {
  const corners = rectangle({ x: west, y: south }, { x: east, y: north })
  return roofOfCorners(
    id,
    corners.map((point) => ({ point, kind: 'eave' })),
  )
}

export function raised(roof: Roof, rise: number): Roof {
  return { ...roof, plateHeight: SAMPLE_PLATE_HEIGHT_MM + rise }
}

export function withSides(roof: Roof, kinds: Record<string, RoofEdgeKind>): Roof {
  return { ...roof, outline: withKinds(roof.outline, kinds) }
}

export function turned(roof: Roof): Roof {
  return { ...roof, outline: rotated(roof.outline, THIRTY_DEGREES_RAD) }
}

export function joinedSidesOf(roof: Roof, roofsOfTheFloor: Roof[]): string[] {
  const floor = sampleFloor('ground', 0, { roofs: roofsOfTheFloor })
  return [...endsJoiningAnotherRoof(roof, floor)].sort()
}

export function joinedSidesOfEach(roofs: Roof[]): JoinedSides {
  return roofs.map((roof) => [roof.id, joinedSidesOf(roof, roofs)])
}

/** The roofs of a floor after a press on "Gable" for one of them, as the floor stands then. */
function withGablePressed(roofs: Roof[], roofId: string): Roof[] {
  const floor = sampleFloor('ground', 0, { roofs })
  return roofs.map((roof) => {
    if (roof.id !== roofId) return roof
    const kinds = edgeKindsForForm(roof.outline, 'gable', roofEndsOnFloor(roof, floor))
    return { ...roof, outline: withKinds(roof.outline, kinds) }
  })
}

function ordersOf<Item>(items: Item[]): Item[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, index) =>
    ordersOf(items.filter((_, other) => other !== index)).map((rest) => [item, ...rest]),
  )
}

/** The roofs after a press on "Gable" for each of them, once for every order of the presses. */
export function gabledInEveryPressOrder(roofs: Roof[]): Roof[][] {
  return ordersOf(roofs.map(({ id }) => id)).map((order) => order.reduce(withGablePressed, roofs))
}

export function gableSidesOfEach(roofs: Roof[]): JoinedSides {
  return roofs.map((roof) => [
    roof.id,
    roof.outline.filter(({ kind }) => kind === 'gable').map(({ id }) => id),
  ])
}
