import type { Floor, FurnitureInstance } from '../../model/types'

// Returns a new floor whose furniture item matching `furnitureId` is replaced by `update(furniture)`;
// all other furniture items are reference-equal.
export function mapTargetFurniture(
  floor: Floor,
  furnitureId: string,
  update: (furniture: FurnitureInstance) => FurnitureInstance,
): Floor {
  return {
    ...floor,
    furniture: floor.furniture.map((furniture) =>
      furniture.id === furnitureId ? update(furniture) : furniture,
    ),
  }
}
