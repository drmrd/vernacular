import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type EditorSession,
} from '../../../bridge'
import { ROOF_KIND_ID, createEmptyProject, createFloor, type Project } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { ElementInspectorScene } from '../element-inspector-scene-test-support'
import { roofEditor } from './roof-editor'

afterEach(cleanup)

const FIRST_ROOF = { kind: ROOF_KIND_ID, id: 'roof-first' }
const SECOND_ROOF = { kind: ROOF_KIND_ID, id: 'roof-second' }

function projectWithTwoRoofsOfOnePitch(): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    {
      ...createFloor('Upper', { id: 'upper' }),
      roofs: [sampleRoof({}, { id: FIRST_ROOF.id }), sampleRoof({}, { id: SECOND_ROOF.id })],
    },
  ]
  return project
}

function inspectorOf(session: EditorSession, element: typeof FIRST_ROOF) {
  return (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <ElementInspectorScene
          editor={roofEditor}
          session={session}
          element={element}
          activeFloorId="upper"
        />
      </SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
}

describe('Roof inspector pitch field across a change of selection', () => {
  it('does not show text typed but not committed for one roof once another roof is selected', async () => {
    const user = userEvent.setup()
    const session = createEditorSession(projectWithTwoRoofsOfOnePitch())
    const { rerender } = render(inspectorOf(session, FIRST_ROOF))
    const storedText = (screen.getByLabelText('Pitch') as HTMLInputElement).value
    await user.clear(screen.getByLabelText('Pitch'))
    await user.type(screen.getByLabelText('Pitch'), '9')

    rerender(inspectorOf(session, SECOND_ROOF))

    expect(screen.getByLabelText('Pitch')).toHaveValue(storedText)
  })
})
