import type { Point } from '../../core'

/** A wall that a corner added, and the step that recorded it when the caller keeps steps. */
export interface AddedWall<Step> {
  id: string
  step: Step | undefined
}

export interface RunCorner<Step> {
  point: Point
  /** Absent for the first corner, and for a corner whose segment lay on walls that stood already. */
  wall: AddedWall<Step> | undefined
}

/** The corners of a run from its first one up to a wall, and those placed after it that added no wall. */
export type RunLine<Step> = readonly RunCorner<Step>[]

/**
 * One line for the first corner and one for each wall that the run added, in that order. The line
 * of a wall that is gone stays, because an undo or a redo can bring the wall back.
 */
export type WallRunRecord<Step> = readonly RunLine<Step>[]

/** The line the run goes on from: that of its last wall that stands, else that of its first corner. */
export function liveLine<Step>(
  record: WallRunRecord<Step>,
  stands: (wallId: string) => boolean,
): RunLine<Step> | undefined {
  return record
    .filter((line) => {
      const lastWall = line.filter(({ wall }) => wall !== undefined).at(-1)?.wall
      return lastWall === undefined || stands(lastWall.id)
    })
    .at(-1)
}

/**
 * Adds a corner at the end of the live line. A corner with a wall starts a line of its own. A corner
 * without one that is not on that line belongs to a path the run has left, so it is dropped, or the
 * run would come back to it.
 */
export function withCorner<Step>(
  record: WallRunRecord<Step>,
  live: RunLine<Step> | undefined,
  corner: RunCorner<Step>,
): WallRunRecord<Step> {
  if (live === undefined) return [[corner]]
  const extended = [...live, corner]
  if (corner.wall === undefined) return replaceLine(record, live, extended)
  const earlier = record.map((line) =>
    line.filter((kept) => kept.wall !== undefined || live.includes(kept)),
  )
  return [...earlier, extended]
}

/** Takes the last corner off the live line. The run ends when that is its first corner. */
export function withoutLastCorner<Step>(
  record: WallRunRecord<Step>,
  live: RunLine<Step>,
): WallRunRecord<Step> {
  return live.length === 1 ? [] : replaceLine(record, live, live.slice(0, -1))
}

function replaceLine<Step>(
  record: WallRunRecord<Step>,
  line: RunLine<Step>,
  replacement: RunLine<Step>,
): WallRunRecord<Step> {
  return record.map((candidate) => (candidate === line ? replacement : candidate))
}
