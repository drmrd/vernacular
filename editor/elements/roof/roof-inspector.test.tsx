import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  ROOF_KIND_ID,
  createEmptyProject,
  createFloor,
  roofFormsFor,
  type Project,
  type Roof,
} from '../../../core'
import {
  GABLE_KINDS,
  HIP_KINDS,
  SAMPLE_OVERHANG_MM,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SAMPLE_RAKE_OVERHANG_MM,
  SHED_KINDS,
  sampleRoof,
} from '../../../core/roof/roof-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { roofEditor } from './roof-editor'
import { RoofInspector } from './roof-inspector'

afterEach(cleanup)

const ROOF_REF = { kind: ROOF_KIND_ID, id: 'roof-sample' }

function projectWith(roofs: Roof[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', { id: 'ground' }),
    { ...createFloor('Upper', { id: 'upper' }), roofs },
  ]
  return project
}

function renderRoof(roof: Roof) {
  return renderElementInspector(roofEditor, { project: projectWith([roof]), element: ROOF_REF })
}

function storedKinds(project: Project): string[] {
  return (project.floors[1]?.roofs?.[0]?.outline ?? []).map((edge) => edge.kind)
}

function formGroup() {
  return screen.getByRole('group', { name: 'Form' })
}

function pressedForms(): string[] {
  return within(formGroup())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent ?? '')
}

describe('Roof editor inspector form buttons', () => {
  it('offers the forms the outline can take as buttons, in the order hip, mansard, gable, gambrel, shed', () => {
    renderRoof(sampleRoof())

    expect(
      within(formGroup())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Hip', 'Mansard', 'Gable', 'Gambrel', 'Shed'])
  })

  it.each([
    { form: 'Hip', kinds: {} },
    { form: 'Gable', kinds: { east: 'gable', west: 'gable' } as const },
    { form: 'Shed', kinds: { east: 'gable', north: 'gable', west: 'gable' } as const },
  ])('shows the form the edges read as, as the pressed button: $form', ({ form, kinds }) => {
    renderRoof(sampleRoof(kinds))

    expect(pressedForms()).toEqual([form])
    expect(screen.queryByText('Mixed')).not.toBeInTheDocument()
  })

  it('presses no button and says "Mixed" for edges that read as no form', () => {
    renderRoof(sampleRoof({ north: 'gable', west: 'gable' }))

    expect(pressedForms()).toEqual([])
    expect(screen.getByText('Mixed')).toBeInTheDocument()
  })

  it('presses no button and says "Mixed" for a two-plane roof whose edges read as no form', () => {
    renderRoof(
      sampleRoof(
        { north: 'gable', west: 'gable' },
        { profile: { breaks: [{ height: 1000, pitchAbove: 0.25 }] } },
      ),
    )

    expect(pressedForms()).toEqual([])
    expect(screen.getByText('Mixed')).toBeInTheDocument()
  })

  it('offers no form that the outline cannot take with its abutting edges', () => {
    const roof = sampleRoof({ south: 'abutting', west: 'abutting' })
    expect(roofFormsFor(roof.outline)).toEqual(['hip', 'shed'])

    renderRoof(roof)

    expect(
      within(formGroup())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Hip', 'Mansard', 'Shed'])
  })

  it('sets the edge kinds of the chosen form with one command', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof())

    await user.click(within(formGroup()).getByRole('button', { name: 'Gable' }))

    expect(storedKinds(session.getProject())).toEqual(['eave', 'gable', 'eave', 'gable'])
    expect(pressedForms()).toEqual(['Gable'])
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(['eave', 'eave', 'eave', 'eave'])
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the pitch of a plain roof when it takes another plain form', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof())

    await user.click(within(formGroup()).getByRole('button', { name: 'Gable' }))

    expect(session.getProject().floors[1]?.roofs?.[0]?.pitch).toBe(SAMPLE_PITCH)
  })

  it('dispatches nothing when the pressed form is chosen again', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof())

    await user.click(within(formGroup()).getByRole('button', { name: 'Hip' }))

    expect(session.canUndo()).toBe(false)
    expect(storedKinds(session.getProject())).toEqual(['eave', 'eave', 'eave', 'eave'])
  })

  it('shows nothing when the scene holds no node for the roof', () => {
    renderElementInspector(roofEditor, { project: projectWith([]), element: ROOF_REF })

    expect(screen.queryByRole('group', { name: 'Form' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Roof editor inspector finish', () => {
  it('shows the finish section with its "Applies to" choice for the inspected roof', () => {
    renderRoof(sampleRoof())

    expect(screen.getByRole('group', { name: 'Applies to' })).toBeInTheDocument()
  })
})

describe('Roof editor inspector ridge turn', () => {
  function turnRidgeButton() {
    return screen.getByRole('button', { name: 'Turn ridge' })
  }

  it('swaps the eaves and the gables of a gable roof with one command', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof(GABLE_KINDS))

    await user.click(turnRidgeButton())

    expect(storedKinds(session.getProject())).toEqual(['gable', 'eave', 'gable', 'eave'])
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(['eave', 'gable', 'eave', 'gable'])
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the profile of a two-plane gable roof through a turn', async () => {
    const user = userEvent.setup()
    const profile = { breaks: [{ height: 1000, pitchAbove: 0.25 }] }
    const { session } = renderRoof(sampleRoof(GABLE_KINDS, { profile }))

    await user.click(turnRidgeButton())

    const stored = session.getProject().floors[1]?.roofs?.[0]
    expect(stored?.outline.map((edge) => edge.kind)).toEqual(['gable', 'eave', 'gable', 'eave'])
    expect(stored?.profile).toEqual(profile)
  })

  it('moves the eave of a shed roof to the next free edge', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof(SHED_KINDS))

    await user.click(turnRidgeButton())

    expect(storedKinds(session.getProject())).toEqual(['gable', 'eave', 'gable', 'gable'])
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(['eave', 'gable', 'gable', 'gable'])
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    { roof: 'hip', kinds: HIP_KINDS },
    // A mixed roof has no ridge to turn, so the turn maps its edges onto themselves.
    { roof: 'mixed', kinds: { ...HIP_KINDS, north: 'gable' } as const },
  ])('offers "Turn ridge" disabled for a $roof roof the turn leaves unchanged', ({ kinds }) => {
    renderRoof(sampleRoof(kinds))

    expect(turnRidgeButton()).toBeDisabled()
  })

  it('dispatches nothing when the disabled button is clicked', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof(HIP_KINDS))

    await user.click(turnRidgeButton())

    expect(session.canUndo()).toBe(false)
    expect(storedKinds(session.getProject())).toEqual(['eave', 'eave', 'eave', 'eave'])
  })

  it('enables the button again after a turn and restores the kinds with a second turn', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof(GABLE_KINDS))

    await user.click(turnRidgeButton())
    expect(turnRidgeButton()).toBeEnabled()
    await user.click(turnRidgeButton())

    expect(storedKinds(session.getProject())).toEqual(['eave', 'gable', 'eave', 'gable'])
  })

  it('undoes a turn in one step', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof(GABLE_KINDS))

    await user.click(turnRidgeButton())
    act(() => session.undo())

    expect(storedKinds(session.getProject())).toEqual(['eave', 'gable', 'eave', 'gable'])
    expect(session.canUndo()).toBe(false)
  })
})

describe('Roof editor inspector pitch field', () => {
  const THIRTY_DEGREES_AS_PITCH = Math.tan(Math.PI / 6)
  const TWENTY_DEGREES_AS_PITCH = Math.tan(Math.PI / 9)

  function storedRoof(project: Project): Roof | undefined {
    return project.floors[1]?.roofs?.[0]
  }

  async function enterPitch(user: ReturnType<typeof userEvent.setup>, degrees: string) {
    const input = screen.getByLabelText('Pitch')
    await user.clear(input)
    await user.type(input, `${degrees}{Enter}`)
  }

  it('dispatches the stored parameters with the new pitch only changed', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof())

    await enterPitch(user, '30')

    const stored = storedRoof(session.getProject())
    expect(stored?.pitch).toBeCloseTo(THIRTY_DEGREES_AS_PITCH, 10)
    expect(stored?.overhang).toBe(SAMPLE_OVERHANG_MM)
    expect(stored?.rakeOverhang).toBe(SAMPLE_RAKE_OVERHANG_MM)
    expect(stored?.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('undoes two pitch commits in a row in two steps, the first giving back the first commit', async () => {
    const user = userEvent.setup()
    const { session } = renderRoof(sampleRoof())

    await enterPitch(user, '30')
    await enterPitch(user, '20')
    expect(storedRoof(session.getProject())?.pitch).toBeCloseTo(TWENTY_DEGREES_AS_PITCH, 10)
    act(() => session.undo())
    expect(storedRoof(session.getProject())?.pitch).toBeCloseTo(THIRTY_DEGREES_AS_PITCH, 10)
    act(() => session.undo())

    expect(storedRoof(session.getProject())?.pitch).toBe(SAMPLE_PITCH)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Roof inspector given a project that disagrees with the scene', () => {
  function renderWithProject(project: Project) {
    const session = createEditorSession(projectWith([sampleRoof()]))
    const graph = session.getSceneGraph()
    const nodes = singleSelectedElement([ROOF_REF], graph, BUILTIN_ELEMENT_KINDS)?.nodes ?? []
    expect(nodes).not.toHaveLength(0)
    render(
      <EditorSessionProvider session={session}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <RoofInspector
            element={ROOF_REF}
            nodes={nodes}
            project={project}
            graph={graph}
            activeFloorId="upper"
            dispatch={() => undefined}
          />
        </SurfaceSelectionProvider>
      </EditorSessionProvider>,
    )
  }

  it('shows nothing when the floor of the node holds no roof with the id', () => {
    renderWithProject(projectWith([]))

    expect(screen.queryByRole('group', { name: 'Form' })).not.toBeInTheDocument()
  })

  it('shows nothing when the floor of the node is gone', () => {
    const project = projectWith([sampleRoof()])
    project.floors = project.floors.filter((floor) => floor.id !== 'upper')

    renderWithProject(project)

    expect(screen.queryByRole('group', { name: 'Form' })).not.toBeInTheDocument()
  })
})
