import { createContext, useContext, type ReactNode } from 'react'
import {
  surfaceKey,
  surfaceRefsByRole,
  type SceneGraph,
  type SurfaceRef,
  type SurfaceTextureRole,
  type SurfaceTextureRoleMap,
  type SurfaceTreatment,
} from '../../core'
import type { SurfaceImageAssignment, SurfaceImageAssignments } from './surface-images'

// Interim path, gated to a development build (ADR-0249): removal is tracked in #1294.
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
  const assignments: Record<string, SurfaceImageAssignment> = {}
  if (roles === undefined) return assignments
  const refsByRole = surfaceRefsByRole(graph)
  for (const [role, refs] of Object.entries(refsByRole) as [SurfaceTextureRole, SurfaceRef[]][]) {
    const texture = roles[role]
    if (texture === undefined) continue
    for (const ref of refs) {
      const key = surfaceKey(ref)
      if (!Object.hasOwn(paint, key)) assignments[key] = { texture, rotationDeg: 0 }
    }
  }
  return assignments
}
