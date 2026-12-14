import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createDimension,
  createEmptyProject,
  createFloor,
  DIMENSION_KIND_ID,
  type Dimension,
  type Project,
  type UnitSystem,
} from '../../../core'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import { createEditorSession } from '../../../session/testing'
import { renderElementInspector } from '../element-editor-test-support'
import { ElementInspectorScene } from '../element-inspector-scene-test-support'
import { dimensionEditor } from './dimension-editor'

afterEach(cleanup)

const DIMENSION_LENGTH_MM = 1000
const THREE_FEET_MM = 914.4
const DIMENSION_ID = 'dim-a'
const OTHER_DIMENSION_ID = 'dim-b'

function dimensionOfLength(id: string, length: number): Dimension {
  return createDimension({ id, start: { x: 0, y: 0 }, end: { x: length, y: 0 } })
}

function refOf(id: string) {
  return { kind: DIMENSION_KIND_ID, id }
}

function projectOn(
  floors: { id: string; dimensions: Dimension[] }[],
  units: UnitSystem = 'metric',
): Project {
  const project = createEmptyProject({
    name: 'T',
    units,
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = floors.map(({ id, dimensions }) => {
    const floor = createFloor(id, { id })
    floor.dimensions = dimensions
    return floor
  })
  return project
}

describe('Dimension editor inspector section', () => {
  it('shows the length of the dimension in the units of the project', () => {
    renderElementInspector(dimensionEditor, {
      project: projectOn([
        { id: 'g', dimensions: [dimensionOfLength(DIMENSION_ID, DIMENSION_LENGTH_MM)] },
      ]),
      element: refOf(DIMENSION_ID),
    })

    expect(screen.getByText('1.00 m')).toBeInTheDocument()
  })

  it('shows the length of the dimension in feet when the project is imperial', () => {
    renderElementInspector(dimensionEditor, {
      project: projectOn(
        [{ id: 'g', dimensions: [dimensionOfLength(DIMENSION_ID, THREE_FEET_MM)] }],
        'imperial',
      ),
      element: refOf(DIMENSION_ID),
    })

    expect(screen.getByText(/^3'/)).toBeInTheDocument()
  })

  it('removes the dimension from its own floor', async () => {
    const user = userEvent.setup()
    const { session } = renderElementInspector(dimensionEditor, {
      project: projectOn([
        { id: 'g', dimensions: [dimensionOfLength(OTHER_DIMENSION_ID, DIMENSION_LENGTH_MM)] },
        { id: 'u', dimensions: [dimensionOfLength(DIMENSION_ID, DIMENSION_LENGTH_MM)] },
      ]),
      element: refOf(DIMENSION_ID),
      activeFloorId: 'g',
    })

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Confirm remove' }))

    const [ground, upper] = session.getProject().floors
    expect(ground?.dimensions.map((dimension) => dimension.id)).toEqual([OTHER_DIMENSION_ID])
    expect(upper?.dimensions).toEqual([])
  })

  it('shows "Remove" unarmed after another dimension is selected', async () => {
    const user = userEvent.setup()
    const session = createEditorSession(
      projectOn([
        {
          id: 'g',
          dimensions: [
            dimensionOfLength(DIMENSION_ID, DIMENSION_LENGTH_MM),
            dimensionOfLength(OTHER_DIMENSION_ID, DIMENSION_LENGTH_MM),
          ],
        },
      ]),
    )
    const sectionFor = (id: string) => (
      <EditorSessionProvider session={session}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <ElementInspectorScene
            editor={dimensionEditor}
            session={session}
            element={refOf(id)}
            activeFloorId="g"
          />
        </SurfaceSelectionProvider>
      </EditorSessionProvider>
    )
    const { rerender } = render(sectionFor(DIMENSION_ID))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByRole('button', { name: 'Confirm remove' })).toBeInTheDocument()

    rerender(sectionFor(OTHER_DIMENSION_ID))

    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm remove' })).not.toBeInTheDocument()
  })

  it('shows nothing when the dimension has no node', () => {
    renderElementInspector(dimensionEditor, {
      project: projectOn([{ id: 'g', dimensions: [] }]),
      element: refOf(DIMENSION_ID),
    })

    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Length/)).not.toBeInTheDocument()
  })
})
