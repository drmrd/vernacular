import { useState } from 'react'
import type { FinishRegion } from '../../core'

interface AreasInUse {
  /** The area that is the active surface. */
  area: FinishRegion | undefined
  /** Whether the active surface is an area that is no longer here, as after an undo of its adding. */
  hasLostArea: boolean
  /** Whether the surface to edit, when it is no area, is the whole that the areas lie on. */
  isOnWhole: boolean
}

/**
 * Whether "An area" is chosen, and the switch for its list. The list stays while no area is chosen,
 * also when the chosen one is lost, until the active surface is no longer the whole. A chosen area
 * that gives way to another surface, as by a click beside it in the 3D view, takes the list with it.
 */
export function useAreasShown({ area, hasLostArea, isOnWhole }: AreasInUse) {
  const [before, setBefore] = useState<'area' | 'list' | 'none'>('none')
  const hadList = before === 'list' || (before === 'area' && hasLostArea)
  const withoutArea = hadList && isOnWhole ? 'list' : 'none'
  const now = area ? 'area' : withoutArea
  if (now !== before) setBefore(now)
  const showList = (isShown: boolean): void => setBefore(isShown ? 'list' : 'none')
  return [now !== 'none', showList] as const
}
