import { useContext, useEffect, type ReactNode } from 'react'
import { followSelectedRooms } from '../selection/room-selection-follower'
import type { SelectionStore } from '../selection/selection-store'
import { EditorSessionContext } from './editor-session-context'
import { SelectionContext } from './selection-context'

export interface SelectionProviderProps {
  store: SelectionStore
  children: ReactNode
}

/**
 * Lives in the provider so every tree that has both a session and a selection gets it, test
 * harnesses included. It does nothing when no `EditorSessionProvider` sits above.
 */
function useSelectedRoomsFollowingSession(store: SelectionStore): void {
  const session = useContext(EditorSessionContext)
  useEffect(
    () => (session === null ? undefined : followSelectedRooms(session, store)),
    [session, store],
  )
}

export function SelectionProvider({ store, children }: SelectionProviderProps) {
  useSelectedRoomsFollowingSession(store)
  return <SelectionContext.Provider value={store}>{children}</SelectionContext.Provider>
}
