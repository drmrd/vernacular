import type { Project } from '../../model/types'

/** Assigns `state.paint` only for a new map, so an edit that keeps the paint records nothing. */
export function replacePaint(state: Project, paint: Project['paint']): void {
  if (paint !== state.paint) {
    state.paint = paint
  }
}
