import type { DrawnIndoorFace, UnitPreferences } from '../../core'
import type { StoryWallPaint } from '../paint/without-own-finish'

/** What the inspector knows about the sides of a wall that face a room. */
export interface IndoorWall {
  /** The stretches of this wall toward rooms and what each draws, in the order of `drawnIndoorFaces`. */
  readonly faces: readonly DrawnIndoorFace[]
  /** The paint, the outdoor faces, and the gable walls of the story of the wall, as `withoutOwnFinish` takes them. */
  readonly story: StoryWallPaint
  readonly preferences: UnitPreferences
}
