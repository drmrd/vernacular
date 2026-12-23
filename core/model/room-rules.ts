import { assertPositiveLength } from '../units/length-bounds'

export function requireRoomCeilingHeight(ceilingHeight: number): void {
  assertPositiveLength(ceilingHeight, 'Ceiling height')
}
