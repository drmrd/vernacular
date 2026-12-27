import { useEffect } from 'react'
import { surfaceKey } from '../../core'
import { useActiveSurface, useSurfaceSelection } from '../../bridge'
import {
  optionOfSide,
  sideOnWall,
  type WallFaceOption,
  type WallFaceOptions,
} from './wall-face-options'

/**
 * The option the section shows and edits: the one of the active surface, else the one that the side
 * of that surface has, else the first. An active face of this wall that has no option now, as after
 * an undo that opened its room, gives way to the shown one, because "Apply texture" writes to the
 * active surface.
 */
export function useWallFaceOption(wallId: string, options: WallFaceOptions): WallFaceOption {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const activeSide = sideOnWall(active, wallId)
  const activeKey = active === null ? undefined : surfaceKey(active)
  const activeOption = options.find((option) => option.value === activeKey)
  const shown = activeOption ?? optionOfSide(options, activeSide) ?? options[0]
  const hasLostOption = activeSide !== undefined && activeOption === undefined
  useEffect(() => {
    if (hasLostOption) surfaceSelection.select(shown.surface)
  }, [hasLostOption, surfaceSelection, shown.surface])
  return shown
}
