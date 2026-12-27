import type { OutdoorExtent, SurfaceRef, UnitPreferences } from '../../core'

/** What the inspector knows about the cladding of the story that a wall stands on. */
export interface StoryCladding {
  /** Whether the story counts as clad, by the rule of the paint target. */
  readonly hasCladding: boolean
  /** How many walls and bay facets have a cladding of their own on a side that is outdoors now. */
  readonly ownCladdings: number
  /** Every cladding of a wall or bay facet of the story, drawn or not. */
  readonly ownCladdingRefs: readonly SurfaceRef[]
  readonly otherFloorIds: readonly string[]
}

/** What the inspector knows about the sides of a wall that stand in the weather. */
export interface OutdoorWall {
  readonly floorId: string
  readonly extents: Readonly<Record<'left' | 'right', OutdoorExtent>>
  readonly preferences: UnitPreferences
  readonly story: StoryCladding
}
