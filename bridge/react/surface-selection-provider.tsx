import { useContext, useEffect, type ReactNode } from 'react'
import { followActiveRoomSurface } from '../selection/room-surface-follower'
import type { SurfaceSelectionStore } from '../selection/surface-selection-store'
import { EditorSessionContext } from './editor-session-context'
import { SurfaceSelectionContext } from './surface-selection-context'

export interface SurfaceSelectionProviderProps {
  store: SurfaceSelectionStore
  children: ReactNode
}

/** Does nothing when no `EditorSessionProvider` sits above. */
function useActiveRoomSurfaceFollowingSession(store: SurfaceSelectionStore): void {
  const session = useContext(EditorSessionContext)
  useEffect(
    () => (session === null ? undefined : followActiveRoomSurface(session, store)),
    [session, store],
  )
}

export function SurfaceSelectionProvider({ store, children }: SurfaceSelectionProviderProps) {
  useActiveRoomSurfaceFollowingSession(store)
  return (
    <SurfaceSelectionContext.Provider value={store}>{children}</SurfaceSelectionContext.Provider>
  )
}
