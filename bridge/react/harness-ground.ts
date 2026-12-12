import { useLayoutEffect, useState } from 'react'

import type { SceneRoot } from '../../engine'
import { refreshGroundPlane } from '../../engine'
import type { TextureState, TextureStatus } from './texture-cache'

interface AppliedGround {
  root: SceneRoot
  status: TextureStatus
  appearance: TextureState['appearance']
  gradeElevation: number | undefined
}

/**
 * Returns the texture status applied to the drawn root, so `ready` comes only in a commit after
 * the plane was swapped.
 */
export function useHarnessGround(
  root: SceneRoot,
  gradeElevation: number | undefined,
  texture: TextureState,
): TextureStatus {
  const [applied, setApplied] = useState<AppliedGround | null>(null)
  const { appearance, status } = texture
  useLayoutEffect(() => {
    // A scene view root already holds this plane, so the refresh returns early and disposes
    // nothing; it stays so the gate holds for a root built without the ground.
    refreshGroundPlane(root, { gradeElevation, appearance })
    setApplied({ root, status, appearance, gradeElevation })
  }, [root, gradeElevation, appearance, status])
  // The gate compares everything the effect applied.
  return applied?.root === root &&
    applied.status === status &&
    applied.appearance === appearance &&
    applied.gradeElevation === gradeElevation
    ? status
    : 'loading'
}
