import { roomSurfaceKey, surfaceKey, type SurfaceTreatment } from '../../model/paint'

/** The key under which the finish of one kind of surface is stored for an owner. It ends with the id. */
type PaintKeyOf = (ownerId: string) => string

/** The keys of the surfaces that belong to a whole floor. */
export const FLOOR_PAINT_KEYS: readonly PaintKeyOf[] = (
  ['floor', 'ceiling', 'story-exterior'] as const
).map((kind) => (floorId) => surfaceKey({ kind, floorId }))

/** The keys of the surfaces that belong to the room of a room record. */
export const ROOM_PAINT_KEYS: readonly PaintKeyOf[] = (['room-floor', 'room-ceiling'] as const).map(
  (kind) => (recordId) => roomSurfaceKey(kind, recordId),
)

/** An id that the file has, and a new id that stands for a copy of what has it. */
export interface CopiedId {
  readonly id: string
  readonly copyId: string
}

/** The ids that own a finish under one of the keys. */
export function paintedIds(
  paint: Record<string, SurfaceTreatment> | undefined,
  keys: readonly PaintKeyOf[],
): string[] {
  const prefixes = keys.map((keyOf) => keyOf(''))
  return Object.keys(paint ?? {}).flatMap((key) =>
    prefixes.filter((prefix) => key.startsWith(prefix)).map((prefix) => key.slice(prefix.length)),
  )
}

/** The paint in which each copy also has the finishes that its original has under the keys. */
export function withFinishesOfCopies(
  paint: Record<string, SurfaceTreatment>,
  copies: readonly CopiedId[],
  keys: readonly PaintKeyOf[],
): Record<string, SurfaceTreatment> {
  const added = copies.flatMap(({ id, copyId }) =>
    keys.flatMap((keyOf) => {
      const finish = paint[keyOf(id)]
      return finish === undefined ? [] : [[keyOf(copyId), finish] as const]
    }),
  )
  return { ...paint, ...Object.fromEntries(added) }
}
