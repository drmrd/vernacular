import { withoutPaintKeys } from '../../model/paint'
import type { Project } from '../../model/types'

/** Drops every paint key that `isRemoved` matches; reassigns `state.paint` only if a key goes. */
export function removePaintKeys(state: Project, isRemoved: (key: string) => boolean): void {
  const remaining = withoutPaintKeys(state.paint, isRemoved)
  if (remaining !== state.paint) {
    state.paint = remaining
  }
}
