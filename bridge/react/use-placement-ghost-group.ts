import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import type { PlacementGhost } from '../../core'
import { createPlacementGhostGroup, reconcilePlacementGhost } from '../../engine'
import { useRequestFrame } from './use-request-frame'

/**
 * Draws a placement ghost in one group on the persistent scene, beside the scene root, so a pick
 * or an aim never hits it. The group joins the scene while a placement is held, even one with no
 * ghost yet, and is emptied before it leaves; each change asks the on-demand canvas for a frame.
 * The live pane and the scene harness both draw their ghost through this hook, so the harness
 * baselines show the ghost as the pane draws it.
 */
export function usePlacementGhostGroup(ghost: PlacementGhost | null, held: boolean): void {
  const scene = useThree((state) => state.scene)
  const requestFrame = useRequestFrame()
  const group = useMemo(() => createPlacementGhostGroup(), [])

  useLayoutEffect(() => {
    if (!held) return
    scene.add(group)
    return () => {
      reconcilePlacementGhost(group, null)
      scene.remove(group)
    }
  }, [scene, group, held])

  useLayoutEffect(() => {
    reconcilePlacementGhost(group, ghost)
  }, [group, ghost])

  useEffect(() => {
    requestFrame()
  }, [ghost, held, requestFrame])
}
