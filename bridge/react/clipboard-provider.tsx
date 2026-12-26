import { useState, type ReactNode } from 'react'
import { createClipboardStore, type ClipboardStore } from '../clipboard/clipboard-store'
import { ClipboardContext } from './clipboard-context'

export interface ClipboardProviderProps {
  /** Absent makes one store that lasts as long as the provider is mounted. */
  store?: ClipboardStore
  children: ReactNode
}

export function ClipboardProvider({ store, children }: ClipboardProviderProps) {
  const [own] = useState(createClipboardStore)
  return <ClipboardContext.Provider value={store ?? own}>{children}</ClipboardContext.Provider>
}
