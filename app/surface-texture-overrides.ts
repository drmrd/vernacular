// Interim path (issue #1272): a development build reads `?surfaceTextures=` so a texture can be
// tried on a role's surfaces before the project format stores surface images. Remove this module
// once a surface image is saved in the project and chosen in the editor.
import type { SurfaceTextureRoleMap } from '../core'
import { isDevelopmentBuild } from './development-build'
import { parseSurfaceTextureEntries } from './surface-texture-entries'
import { searchParam } from './url-seams'

export const SURFACE_TEXTURES_PARAM = 'surfaceTextures'

export interface SurfaceTextureRequest {
  developmentBuild: boolean
  /** The value of the `surfaceTextures` URL parameter, or null when the address has none. */
  urlValue: string | null
}

export function surfaceTextureRoleMap(
  request: SurfaceTextureRequest,
): SurfaceTextureRoleMap | undefined {
  if (!request.developmentBuild || request.urlValue === null) return undefined
  const { roles, rejectedEntries } = parseSurfaceTextureEntries(request.urlValue)
  for (const entry of rejectedEntries) {
    console.warn(`surfaceTextures: "${entry}" is not <role>:<asset reference>`)
  }
  console.warn(
    'surfaceTextures is a development-only interim path (issue #1272); it saves nothing to the project.',
  )
  return roles
}

/** Reads the build flag and searchParam('surfaceTextures'). */
export function requestedSurfaceTextureRoleMap(): SurfaceTextureRoleMap | undefined {
  if (!isDevelopmentBuild()) return undefined
  return surfaceTextureRoleMap({
    developmentBuild: true,
    urlValue: searchParam(SURFACE_TEXTURES_PARAM),
  })
}

// The box lets a cached undefined count as read, so the page address is read once.
let cachedPageRoles: { roles: SurfaceTextureRoleMap | undefined } | undefined

/**
 * Reads the page address on first call only, so a remount or a StrictMode render repeats no notice.
 * Tests reset this module state with `vi.resetModules()`.
 */
export function pageSurfaceTextureRoleMap(): SurfaceTextureRoleMap | undefined {
  cachedPageRoles ??= { roles: requestedSurfaceTextureRoleMap() }
  return cachedPageRoles.roles
}
