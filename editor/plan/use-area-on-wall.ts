import { useState } from 'react'
import {
  roomSurfaceRef,
  storyExteriorRef,
  surfaceKey,
  type FinishRegion,
  type SurfaceRef,
} from '../../core'
import { isAreaOn } from '../paint/area-surface'
import type { WallFaceOptions } from './wall-face-options'

export interface AreaOnWall {
  /** The area that is the active surface, when a face of the wall is in its scope. */
  area: FinishRegion | undefined
  /** The active surface, or for an area the walls of the room or the story that it lies on. An area
   *  that is no longer on the wall has those that it was last on. */
  whole: SurfaceRef | null
  /** Whether the active surface is an area that is no longer in the project, or that has no part on
   *  the walls. */
  hasLostArea: boolean
}

/** The walls of the room or the outside of the story that an area lies on, when the wall has it. */
function wholeUnder({ scope }: FinishRegion, options: WallFaceOptions): SurfaceRef | null {
  if (scope.kind === 'story-exterior') {
    const isOnStory = options.some(({ outdoor }) => outdoor?.floorId === scope.floorId)
    return isOnStory ? storyExteriorRef(scope.floorId) : null
  }
  const stretch = options
    .flatMap(({ stretches = [] }) => stretches)
    .find(({ room }) => room.recordId === scope.roomRecordId)
  return stretch ? roomSurfaceRef('room-walls', stretch.room) : null
}

function keyOf(surface: SurfaceRef | null): string | undefined {
  return surface ? surfaceKey(surface) : undefined
}

/** What an active area says about the wall. An area that is no longer in the project, or whose room
 *  or story the wall no longer faces, leaves the whole that it was last on. One that is only on the
 *  ceiling leaves the walls of its room. */
export function useAreaOnWall(
  active: SurfaceRef | null,
  options: WallFaceOptions,
  regions: readonly FinishRegion[],
): AreaOnWall {
  const [lastWhole, setLastWhole] = useState<SurfaceRef | null>(null)
  if (active?.kind !== 'finish-region') {
    return { area: undefined, whole: active, hasLostArea: false }
  }
  const area = regions.find(({ id }) => id === active.regionId)
  if (area === undefined) return { area, whole: lastWhole, hasLostArea: true }
  const whole = wholeUnder(area, options)
  if (whole === null) return { area: undefined, whole: lastWhole, hasLostArea: false }
  if (keyOf(whole) !== keyOf(lastWhole)) setLastWhole(whole)
  if (!isAreaOn(area, 'walls')) return { area: undefined, whole, hasLostArea: true }
  return { area, whole, hasLostArea: false }
}
