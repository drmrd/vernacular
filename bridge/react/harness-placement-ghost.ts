import { useMemo } from 'react'
import type { PlacementGhost } from '../../core'
import type { HarnessScene } from './harness-fixtures'
import { harnessPlacementGhost } from './porch-ghost-harness-fixtures'

/** The placement ghost of a harness scene in `color`; none for a scene without one or no color. */
export function useHarnessPlacementGhost(
  scene: HarnessScene,
  color: string | undefined,
): PlacementGhost | undefined {
  return useMemo(
    () => (color === undefined ? undefined : harnessPlacementGhost(scene, color)),
    [scene, color],
  )
}
