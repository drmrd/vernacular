import type { Decorator } from '@storybook/react-vite'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createSelectionStore,
  type EditorSession,
} from '../../../bridge'
import { createEmptyProject, createFloor, type Project } from '../../../core'

const FLOOR_ID = 'ground'

/** A project with one empty ground floor, which is all the Roof tool options need. */
export function projectWithGroundFloor(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return project
}

/** Mounts a story over the session, with the ground floor active and nothing selected. */
export function withGroundFloorSession(session: EditorSession): Decorator {
  return (story) => (
    <EditorSessionProvider session={session}>
      <ActiveFloorProvider store={createActiveFloorStore(FLOOR_ID)}>
        <SelectionProvider store={createSelectionStore()}>{story()}</SelectionProvider>
      </ActiveFloorProvider>
    </EditorSessionProvider>
  )
}
