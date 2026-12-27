import { withoutPaintKeys } from '../../model/paint'
import type { Project } from '../../model/types'
import { replacePaint } from './replace-paint'

/** Drops every paint key that `isRemoved` matches; keeps `state.paint` if none does. */
export function removePaintKeys(state: Project, isRemoved: (key: string) => boolean): void {
  replacePaint(state, withoutPaintKeys(state.paint, isRemoved))
}
