import { useContext, useEffect, type ReactNode } from 'react'
import { followSelectedRooms } from '../selection/room-selection-follower'
import type { SelectionStore } from '../selection/selection-store'
import { EditorSessionContext } from './editor-session-context'
import { SelectionContext } from './selection-context'

export interface SelectionProviderProps {
  store: SelectionStore
  children: ReactNode
}

export function SelectionProvider({ store, children }: SelectionProviderProps) {
  const session = useContext(EditorSessionContext)
  useEffect(
    () => (session === null ? undefined : followSelectedRooms(session, store)),
    [session, store],
  )
  return <SelectionContext.Provider value={store}>{children}</SelectionContext.Provider>
}
