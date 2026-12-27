import type { OutdoorExtent, UnitPreferences } from '../../core'

/** What the inspector knows about the sides of a wall that stand in the weather. */
export interface OutdoorWall {
  readonly floorId: string
  readonly extents: Readonly<Record<'left' | 'right', OutdoorExtent>>
  readonly preferences: UnitPreferences
}
