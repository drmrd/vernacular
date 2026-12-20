import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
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
const WALL_HEIGHT_MM = 2500
const LOW_PLATE_HEIGHT_MM = 2000
const HIGH_PLATE_HEIGHT_MM = 3000
const NEW_PLATE_HEIGHT_MM = 2800
const LOW_PLATE_NOTICE =
  'The plate height is below the wall height, so the walls show through the roof.'

function projectWith(roof: Roof): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', { id: 'ground' }),
    {
      ...createFloor('Upper', { id: 'upper', defaultCeilingHeight: WALL_HEIGHT_MM }),
      roofs: [roof],
    },
  ]
  return project
}

/** The text a length field shows for a value in millimeters, as meters. */
function metersText(mm: number): string {
  return String(mm / MILLIMETERS_PER_METER)
}

function renderWithDispatch(roof: Roof) {
  const project = projectWith(roof)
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

/** The sentence the roof rules give for a plate height of zero. */
function plateHeightRuleSentence(): string {
  try {
    checkedRoof({ ...sampleRoof(), plateHeight: 0 })
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The roof rules accepted a plate height of zero')
}

function renderImperialAtDefaultCeiling(roof: Roof) {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Upper', { id: 'upper' }), roofs: [roof] }]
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

function roofWithPlate(plateHeight: number): Roof {
  return sampleRoof({}, { plateHeight })
}

describe('Roof inspector plate height', () => {
  it('shows the wall height of the floor in "Plate height" for a roof with no stored plate height', () => {
    renderWithDispatch(sampleRoofWithoutPlateHeight())

    expect(screen.getByLabelText('Plate height')).toHaveValue(metersText(WALL_HEIGHT_MM))
  })

  it('dispatches the stored parameters with the plate height when a height is committed', async () => {
    const dispatch = renderWithDispatch(sampleRoof())
    const user = userEvent.setup()
    const input = screen.getByLabelText('Plate height')

    await user.clear(input)
    await user.type(input, `${metersText(NEW_PLATE_HEIGHT_MM)}{Enter}`)

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0]
    expect(command?.type).toBe(SET_ROOF_PARAMETERS)
    expect(command?.params).toStrictEqual({
      floorId: 'upper',
      roofId: ROOF_REF.id,
      parameters: {
        pitch: SAMPLE_PITCH,
        overhang: SAMPLE_OVERHANG_MM,
        rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
        plateHeight: NEW_PLATE_HEIGHT_MM,
      },
    })
  })

  it('dispatches the parameters with no plate height key when "Use wall height" is pressed', async () => {
    const dispatch = renderWithDispatch(sampleRoof())
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Use wall height' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0]
    expect(command?.type).toBe(SET_ROOF_PARAMETERS)
    expect(command?.params).toStrictEqual({
      floorId: 'upper',
      roofId: ROOF_REF.id,
      parameters: {
        pitch: SAMPLE_PITCH,
        overhang: SAMPLE_OVERHANG_MM,
        rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
      },
    })
    const parameters = (command?.params as { parameters: object }).parameters
    expect('plateHeight' in parameters).toBe(false)
  })

  it('dispatches nothing when focus passes through "Plate height" of a roof with no stored plate height', async () => {
    const dispatch = renderWithDispatch(sampleRoofWithoutPlateHeight())
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Plate height'))
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('dispatches nothing and keeps "Use wall height" disabled when focus passes through "Plate height" at the default ceiling height in an imperial project', async () => {
    const dispatch = renderImperialAtDefaultCeiling(sampleRoofWithoutPlateHeight())
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Plate height'))
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Use wall height' })).toBeDisabled()
  })

  it('marks "Plate height" invalid and leaves the roof as it was for a plate height the rule refuses', async () => {
    const { session } = renderElementInspector(roofEditor, {
      project: projectWith(sampleRoof()),
      element: ROOF_REF,
      activeFloorId: 'upper',
    })
    const user = userEvent.setup()
    const input = screen.getByLabelText('Plate height')

    await user.clear(input)
    await user.type(input, '0{Enter}')

    expect(screen.getByText(plateHeightRuleSentence())).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(session.getProject().floors[1]?.roofs?.[0]?.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
    expect(session.canUndo()).toBe(false)
  })

  it('offers "Use wall height" disabled for a roof with no stored plate height', () => {
    renderWithDispatch(sampleRoofWithoutPlateHeight())

    expect(screen.getByRole('button', { name: 'Use wall height' })).toBeDisabled()
  })
})

describe('Roof inspector low plate notice', () => {
  it('shows a notice with a status role when the plate height is below the wall height of the floor', () => {
    renderWithDispatch(roofWithPlate(LOW_PLATE_HEIGHT_MM))

    expect(screen.getByRole('status')).toHaveTextContent(LOW_PLATE_NOTICE)
  })

  it.each([
    ['equal to', WALL_HEIGHT_MM],
    ['above', HIGH_PLATE_HEIGHT_MM],
  ])('shows no notice for a plate %s the wall height', (_relation, plateHeight) => {
    renderWithDispatch(roofWithPlate(plateHeight))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(LOW_PLATE_NOTICE)).not.toBeInTheDocument()
  })
})
