import type { Project } from '../../model/types'

/** Drops every paint key that `isRemoved` matches; reassigns `state.paint` only if a key goes. */
export function removePaintKeys(state: Project, isRemoved: (key: string) => boolean): void {
  if (state.paint === undefined) {
    return
  }
  const kept = Object.entries(state.paint).filter(([key]) => !isRemoved(key))
  if (kept.length === Object.keys(state.paint).length) {
    return
  }
  // The paint field treats an absent map as "none", so an emptied map collapses to undefined.
  state.paint = kept.length > 0 ? Object.fromEntries(kept) : undefined
}
