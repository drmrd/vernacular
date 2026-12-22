import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import type { PlacementGhost } from '../../core'
import { createPlacementGhostGroup, reconcilePlacementGhost } from '../../engine'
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

/** Draws the ghost in a group beside the scene root, and empties the group before it leaves. */
export function useHarnessPlacementGhostGroup(ghost: PlacementGhost | undefined): void {
  const scene = useThree((state) => state.scene)
  useLayoutEffect(() => {
    if (ghost === undefined) return
    const group = createPlacementGhostGroup()
    reconcilePlacementGhost(group, ghost)
    scene.add(group)
    return () => {
      reconcilePlacementGhost(group, null)
      scene.remove(group)
    }
  }, [scene, ghost])
}
