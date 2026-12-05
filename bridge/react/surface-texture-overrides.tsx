import { createContext, useContext, type ReactNode } from 'react'
import {
  surfaceKey,
  surfaceRefsByRole,
  type SceneGraph,
  type SurfaceTextureRoleMap,
  type SurfaceTreatment,
} from '../../core'
import type { SurfaceImageAssignments } from './surface-images'

const SurfaceTextureOverridesContext = createContext<SurfaceTextureRoleMap | undefined>(undefined)

export function SurfaceTextureOverridesProvider(props: {
  roles: SurfaceTextureRoleMap | undefined
  children: ReactNode
}) {
  return (
    <SurfaceTextureOverridesContext.Provider value={props.roles}>
      {props.children}
    </SurfaceTextureOverridesContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- the hook is the read half of this provider's public contract and ships beside it; this slice's test imports it from ./surface-texture-overrides.
export function useSurfaceTextureOverrides(): SurfaceTextureRoleMap | undefined {
  return useContext(SurfaceTextureOverridesContext)
}

/** One assignment per surface of each mapped role, skipping every surface key in `paint`. */
// eslint-disable-next-line react-refresh/only-export-components -- the pure assignment rule ships beside the provider whose roles it reads; this slice's test imports it from ./surface-texture-overrides.
export function overrideAssignments(
  graph: SceneGraph,
  roles: SurfaceTextureRoleMap | undefined,
  paint: Record<string, SurfaceTreatment>,
): SurfaceImageAssignments {
  const assignments: Record<string, SurfaceImageAssignments[string]> = {}
  if (roles === undefined) return assignments
  const refsByRole = surfaceRefsByRole(graph)
  for (const [role, texture] of Object.entries(roles) as [
    keyof typeof refsByRole,
    typeof roles.floor,
  ][]) {
    if (texture === undefined) continue
    for (const ref of refsByRole[role]) {
      const key = surfaceKey(ref)
      if (!(key in paint)) assignments[key] = { texture, rotationDeg: 0 }
    }
  }
  return assignments
}
