import { useContext, useEffect, type ReactNode } from 'react'
import { dropMissingElements } from '../selection/drop-missing-elements'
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
function useSelectionFollowingSession(store: SelectionStore): void {
  const session = useContext(EditorSessionContext)
  useEffect(() => {
    if (session === null) return undefined
    // Listeners run in the order in which they subscribed: a room with a new id is followed first.
    const stopFollowing = followSelectedRooms(session, store)
    const stopDropping = dropMissingElements(session, store)
    return () => {
      stopFollowing()
      stopDropping()
    }
  }, [session, store])
}

export function SelectionProvider({ store, children }: SelectionProviderProps) {
  useSelectionFollowingSession(store)
  return <SelectionContext.Provider value={store}>{children}</SelectionContext.Provider>
}
