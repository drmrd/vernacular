import { act } from '@testing-library/react'
import type { SurfaceSelectionStore } from '../../bridge'
import type { SurfaceRef } from '../../core'

/** What a probe of the plan read, of which only the surface selection matters here. */
interface SurfaceProbe {
  surfaces?: SurfaceSelectionStore
}

/** The surface selection of the plan, which only a plan in a surface selection provider has. */
function surfaceStore({ surfaces }: SurfaceProbe): SurfaceSelectionStore {
  if (surfaces === undefined) throw new Error('activateSurface needs a SurfaceSelectionProvider')
  return surfaces
}

/** Makes `surface` the active one, which a paint would go onto; null leaves none active. */
const surfaceActivator = (probe: SurfaceProbe) => (surface: SurfaceRef | null) =>
  act(() => {
    if (surface === null) surfaceStore(probe).clear()
    else surfaceStore(probe).select(surface)
  })

/** Sets the active surface, and reads the one that the inspector and the library would read. */
export const surfaceProbes = (probe: SurfaceProbe) => ({
  activateSurface: surfaceActivator(probe),
  activeSurface: () => surfaceStore(probe).getActiveSurface(),
})
