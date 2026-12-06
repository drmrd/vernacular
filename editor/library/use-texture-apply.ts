import { useCallback } from 'react'

import { useActiveSurface, useEditorSession, useProjectPaint } from '../../bridge'
import { resolveSurfacePaint, surfaceKey, type AssetReference } from '../../core'
import type { TextureItem } from '../../session'
import { chooseTextureCommand } from '../paint/texture-choice'

export interface TextureApply {
  canApply: boolean
  /** The texture of the active surface when its finish is a tiled image, else null. */
  activeTexture: AssetReference | null
  apply: (item: TextureItem) => void
}

export function useTextureApply(): TextureApply {
  const surface = useActiveSurface()
  const session = useEditorSession()
  const paint = useProjectPaint()
  const current = surface === null ? undefined : paint[surfaceKey(surface)]
  const activeTexture = current?.kind === 'tiled-image' ? current.texture : null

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
