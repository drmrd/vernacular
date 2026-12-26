import { createContext, useContext, useState } from 'react'
import { createClipboardStore, type ClipboardStore } from '../clipboard/clipboard-store'

export const ClipboardContext = createContext<ClipboardStore | null>(null)

/** The store of the provider, or without one a store that lasts as long as the calling component. */
export function useClipboard(): ClipboardStore {
  const provided = useContext(ClipboardContext)
  const [own] = useState(createClipboardStore)
  return provided ?? own
}
