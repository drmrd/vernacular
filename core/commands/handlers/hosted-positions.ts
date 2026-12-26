import type { Floor } from '../../model/types'

interface Hosted {
  hostWallId: string
  position: number
}

/** Adds `shift` to the position of each opening and each bay on the wall; all others stay reference-equal. */
export function shiftHostedPositions(floor: Floor, wallId: string, shift: number): Floor {
  if (shift === 0) return floor
  const shifted = <Item extends Hosted>(item: Item): Item =>
    item.hostWallId === wallId ? { ...item, position: item.position + shift } : item
  return {
    ...floor,
    openings: floor.openings.map(shifted),
    ...(floor.bays && { bays: floor.bays.map(shifted) }),
  }
}
