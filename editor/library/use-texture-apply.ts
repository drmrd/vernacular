import { useCallback } from 'react'

import {
  useActiveSurface,
  useEditorSession,
  useProjectPaint,
  useSceneGraph,
  useSelectionIds,
} from '../../bridge'
import { resolveSurfacePaint, shownSurfaceKey, type AssetReference } from '../../core'
import type { TextureItem } from '../../session'
import { isSurfaceOfSelection } from '../paint/entity-surface'
import { chooseTextureCommand, tiledTexture } from '../paint/texture-choice'

export interface TextureApply {
  canApply: boolean
  /** The image the active surface shows, its own or the one of its story, else null. */
  activeTexture: AssetReference | null
  apply: (item: TextureItem) => void
}

export function useTextureApply(): TextureApply {
  const activeSurface = useActiveSurface()
  const selectedIds = useSelectionIds()
  const sceneGraph = useSceneGraph()
  const session = useEditorSession()
  const surface =
    activeSurface !== null && isSurfaceOfSelection(activeSurface, selectedIds, sceneGraph)
      ? activeSurface
      : null
  const paint = useProjectPaint()
  const current = surface === null ? undefined : paint[shownSurfaceKey(paint, surface)]
  const activeTexture = tiledTexture(current)?.texture ?? null

  const apply = useCallback(
    (item: TextureItem) => {
      if (surface === null) return
      const command = chooseTextureCommand(
        surface,
        resolveSurfacePaint(session.getProject(), surface),
        item.reference,
      )
      if (command !== undefined) session.dispatch(command)
    },
    [surface, session],
  )

  return { canApply: surface !== null, activeTexture, apply }
}
