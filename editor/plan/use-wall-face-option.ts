import { useEffect, useState } from 'react'
import { surfaceKey, type SurfaceRef } from '../../core'
import { useActiveSurface, useSurfaceSelection } from '../../bridge'
import {
  optionOfSide,
  sideOnWall,
  type WallFaceOption,
  type WallFaceOptions,
} from './wall-face-options'

/** An option of the "Wall face" switch with the surface that its controls edit. */
interface WallFaceTarget {
  option: WallFaceOption
  surface: SurfaceRef
}

export interface ShownWallFace extends WallFaceTarget {
  /** Makes a surface active, and remembers the side of the wall it was chosen on. */
  select: (surface: SurfaceRef, side: 'left' | 'right') => void
}

/** The option of the active surface. The surface of a story fits each Outside option, so the last
 *  side decides, or else the first one. */
function activeTarget(
  active: SurfaceRef | null,
  options: WallFaceOptions,
  lastSide: 'left' | 'right' | undefined,
): WallFaceTarget | undefined {
  if (active === null) return undefined
  const fitting = options.filter(({ value, outdoor }) =>
    active.kind === 'story-exterior'
      ? outdoor?.floorId === active.floorId
      : value === surfaceKey(active),
  )
  const option = optionOfSide(fitting, lastSide) ?? fitting[0]
  return option && { option, surface: active }
}

/**
 * The option the section shows and the surface it edits: those of the active surface, else the
 * option that the side of that surface has, else the first. A story has no side of its own, so it
 * keeps to the side that was active or chosen last, or else to the side shown first. An active face
 * of this wall or an active story that has no option now, as after an undo that opened its room,
 * gives way to the shown one, because "Apply texture" writes to the active surface.
 */
export function useWallFaceOption(wallId: string, options: WallFaceOptions): ShownWallFace {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const activeSide = sideOnWall(active, wallId)
  const [lastSide, setLastSide] = useState(activeSide)
  const isStoryActive = active?.kind === 'story-exterior'

  const knownSide = activeSide ?? lastSide
  const held = activeTarget(active, options, lastSide)
  const sideToKeep = isStoryActive ? knownSide : activeSide
  const fallback = optionOfSide(options, sideToKeep) ?? options[0]
  const { option, surface } = held ?? { option: fallback, surface: fallback.surface }
  const nextSide = knownSide ?? option.side
  if (nextSide !== lastSide) setLastSide(nextSide)

  const hasLostOption = held === undefined && (activeSide !== undefined || isStoryActive)
  useEffect(() => {
    if (hasLostOption) surfaceSelection.select(surface)
  }, [hasLostOption, surfaceSelection, surface])

  return {
    option,
    surface,
    select: (chosen, side) => {
      setLastSide(side)
      surfaceSelection.select(chosen)
    },
  }
}
