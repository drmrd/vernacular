import { act, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect, vi } from 'vitest'
import type { EditorSession } from '../../../bridge'
import { OPENING_KIND_ID, type Opening, type Project, type UnitSystem } from '../../../core'
import { projectOf, type StoryCase } from '../../../core/scene/opening-stones-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'

export type Part = 'sill' | 'lintel'

/** Each size field with the part and size it edits and the registry size it shows. */
export const SIZE_FIELDS = [
  { label: 'Sill thickness', part: 'sill', size: 'height', registry: '135' },
  { label: 'Sill projection', part: 'sill', size: 'projection', registry: '40' },
  { label: 'Sill extension', part: 'sill', size: 'extension', registry: '50' },
  { label: 'Lintel height', part: 'lintel', size: 'height', registry: '203' },
  { label: 'Lintel projection', part: 'lintel', size: 'projection', registry: '20' },
  { label: 'Lintel extension', part: 'lintel', size: 'extension', registry: '100' },
] as const

export const FOLLOW_STONE = 'Follow the cladding (stone)'
export const FOLLOW_NONE = 'Follow the cladding (none)'

export interface InspectedCase extends Omit<StoryCase, 'openings'> {
  units?: UnitSystem
}

export function projectWith(opening: Opening, { units = 'metric', ...story }: InspectedCase = {}) {
  const project: Project = projectOf({ ...story, openings: [opening] })
  return { ...project, meta: { ...project.meta, units } }
}

/** The inspector of an opening of the sample house, on a live session. */
export function inspect(
  opening: Opening,
  story: InspectedCase = {},
  dispatch?: EditorSession['dispatch'],
) {
  return renderElementInspector(openingEditor, {
    project: projectWith(opening, story),
    element: { kind: OPENING_KIND_ID, id: opening.id },
    ...(dispatch && { dispatch }),
  })
}

/** A dispatch that only records, for a case in which nothing may be dispatched. */
export function recordingDispatch() {
  return vi.fn<EditorSession['dispatch']>()
}

export function storedOpening(session: EditorSession): Opening {
  const opening = session.getProject().floors[0]?.openings[0]
  if (!opening) throw new Error('The sample house has one opening')
  return opening
}

export function listOf(label: 'Sill' | 'Lintel'): HTMLElement {
  return screen.getByLabelText(label)
}

export function fieldOf(label: string): HTMLElement {
  return screen.getByLabelText(label)
}

export function expectNoSizeFields(part: Part): void {
  for (const field of SIZE_FIELDS.filter((candidate) => candidate.part === part)) {
    expect(screen.queryByLabelText(field.label)).not.toBeInTheDocument()
  }
}

export async function enter(user: UserEvent, label: string, text: string): Promise<void> {
  await user.clear(fieldOf(label))
  await user.type(fieldOf(label), `${text}{Enter}`)
}

export function undo(session: EditorSession): void {
  act(() => session.undo())
}
