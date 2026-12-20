import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  MAXIMUM_ROOF_OVERHANG_MM,
  ROOF_KIND_ID,
  SET_ROOF_PARAMETERS,
  checkedRoof,
  createEmptyProject,
  createFloor,
  type Project,
  type Roof,
  type ProjectCommand,
} from '../../../core'
import {
  SAMPLE_OVERHANG_MM,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SAMPLE_RAKE_OVERHANG_MM,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { renderElementInspector } from '../element-editor-test-support'
import { singleSelectedElement } from '../selected-element'
import { roofEditor } from './roof-editor'
import { RoofInspector } from './roof-inspector'

afterEach(cleanup)

const ROOF_REF = { kind: ROOF_KIND_ID, id: 'roof-sample' }
const MILLIMETERS_PER_METER = 1000
const NEW_OVERHANG_MM = 600
const NEW_RAKE_OVERHANG_MM = 700
const NEW_PITCH_DEGREES = 30
const NEW_PITCH = Math.tan(Math.PI / 6)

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
  return renderElementInspector(roofEditor, {
    project: projectWith([roof]),
    element: ROOF_REF,
    activeFloorId: 'upper',
  })
}

function storedRoof(project: Project): Roof | undefined {
  return project.floors[1]?.roofs?.[0]
}

/** The text a length field shows for a value in millimeters, as meters. */
function metersText(mm: number): string {
  return String(mm / MILLIMETERS_PER_METER)
}

async function enterLength(label: string, millimeters: number) {
  const user = userEvent.setup()
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, `${metersText(millimeters)}{Enter}`)
}

/** The sentence the roof rules give for an overhang above the maximum. */
function overhangRuleSentence(): string {
  try {
    checkedRoof({ ...sampleRoof(), overhang: MAXIMUM_ROOF_OVERHANG_MM + 1 })
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The roof rules accepted an overhang above the maximum')
}

describe('Roof inspector overhang fields', () => {
  it('shows "Overhang" and "Rake overhang" with the values of the roof', () => {
    renderRoof(sampleRoof())

    expect(screen.getByLabelText('Overhang')).toHaveValue(metersText(SAMPLE_OVERHANG_MM))
    expect(screen.getByLabelText('Rake overhang')).toHaveValue(metersText(SAMPLE_RAKE_OVERHANG_MM))
  })

  it('dispatches the stored parameters with the overhang only changed', async () => {
    const { session } = renderRoof(sampleRoof())

    await enterLength('Overhang', NEW_OVERHANG_MM)

    const stored = storedRoof(session.getProject())
    expect(stored?.overhang).toBe(NEW_OVERHANG_MM)
    expect(stored?.pitch).toBe(SAMPLE_PITCH)
    expect(stored?.rakeOverhang).toBe(SAMPLE_RAKE_OVERHANG_MM)
    expect(stored?.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('dispatches the stored parameters with the rake overhang only changed', async () => {
    const { session } = renderRoof(sampleRoof())

    await enterLength('Rake overhang', NEW_RAKE_OVERHANG_MM)

    const stored = storedRoof(session.getProject())
    expect(stored?.rakeOverhang).toBe(NEW_RAKE_OVERHANG_MM)
    expect(stored?.pitch).toBe(SAMPLE_PITCH)
    expect(stored?.overhang).toBe(SAMPLE_OVERHANG_MM)
    expect(stored?.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('shows the rule sentence at the field for an overhang above the maximum and leaves the roof as it was', async () => {
    const { session } = renderRoof(sampleRoof())

    await enterLength('Overhang', MAXIMUM_ROOF_OVERHANG_MM + MILLIMETERS_PER_METER)

    expect(screen.getByText(overhangRuleSentence())).toBeInTheDocument()
    expect(screen.getByLabelText('Overhang')).toHaveAttribute('aria-invalid', 'true')
    expect(storedRoof(session.getProject())?.overhang).toBe(SAMPLE_OVERHANG_MM)
    expect(session.canUndo()).toBe(false)
  })
})

function renderWithDispatch(roof: Roof = sampleRoof()) {
  const project = projectWith([roof])
  const session = createEditorSession(project)
  const graph = session.getSceneGraph()
  const nodes = singleSelectedElement([ROOF_REF], graph, BUILTIN_ELEMENT_KINDS)?.nodes ?? []
  const dispatch = vi.fn<(command: ProjectCommand) => void>()
  render(
    <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
      <RoofInspector
        element={ROOF_REF}
        nodes={nodes}
        project={project}
        graph={graph}
        activeFloorId="upper"
        dispatch={dispatch}
      />
    </SurfaceSelectionProvider>,
  )
  return dispatch
}

describe('Roof inspector overhang command', () => {
  it('dispatches only the four roof parameters', async () => {
    const dispatch = renderWithDispatch()

    await enterLength('Overhang', NEW_OVERHANG_MM)

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0]
    expect(command?.type).toBe(SET_ROOF_PARAMETERS)
    expect(command?.params).toStrictEqual({
      floorId: 'upper',
      roofId: ROOF_REF.id,
      parameters: {
        pitch: SAMPLE_PITCH,
        overhang: NEW_OVERHANG_MM,
        rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
        plateHeight: SAMPLE_PLATE_HEIGHT_MM,
      },
    })
  })

  it('dispatches only the four roof parameters when the pitch is committed', async () => {
    const dispatch = renderWithDispatch()
    const user = userEvent.setup()
    const input = screen.getByLabelText('Pitch')

    await user.clear(input)
    await user.type(input, `${NEW_PITCH_DEGREES}{Enter}`)

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0]
    expect(command?.type).toBe(SET_ROOF_PARAMETERS)
    expect(command?.params).toStrictEqual({
      floorId: 'upper',
      roofId: ROOF_REF.id,
      parameters: {
        pitch: NEW_PITCH,
        overhang: SAMPLE_OVERHANG_MM,
        rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
        plateHeight: SAMPLE_PLATE_HEIGHT_MM,
      },
    })
  })

  it('dispatches no plate height when the roof has none stored', async () => {
    const dispatch = renderWithDispatch(sampleRoofWithoutPlateHeight())

    await enterLength('Overhang', NEW_OVERHANG_MM)

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0]
    expect(command?.params).toStrictEqual({
      floorId: 'upper',
      roofId: ROOF_REF.id,
      parameters: {
        pitch: SAMPLE_PITCH,
        overhang: NEW_OVERHANG_MM,
        rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
      },
    })
  })
})
