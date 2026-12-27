import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorSession } from '../../../bridge'
import {
  ROOF_KIND_ID,
  checkedRoof,
  createEmptyProject,
  createFloor,
  type Project,
  type Roof,
} from '../../../core'
import {
  SAMPLE_PLATE_HEIGHT_MM,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from '../../../core/roof/roof-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

afterEach(cleanup)

const ROOF_REF = { kind: ROOF_KIND_ID, id: 'roof-sample' }
const MILLIMETERS_PER_METER = 1000
const WALL_HEIGHT_MM = 2500
const LOW_PLATE_HEIGHT_MM = 2000
const HIGH_PLATE_HEIGHT_MM = 3000
const NEW_PLATE_HEIGHT_MM = 2800
const LOW_PLATE_NOTICE =
  'The plate height is below the wall height, so the roof cuts the walls off below their full height.'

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

function renderRoof(roof: Roof) {
  return renderElementInspector(roofEditor, {
    project: projectWith(roof),
    element: ROOF_REF,
    activeFloorId: 'upper',
  })
}

function storedRoof(project: Project): Roof | undefined {
  return project.floors.find((floor) => floor.id === 'upper')?.roofs?.[0]
}

/** The roof as the press or the typing left it, and that one undo gives all of it back. */
function expectOneStep(session: EditorSession, original: Roof, stored: Roof): void {
  expect(storedRoof(session.getCommittedProject())).toStrictEqual(stored)
  act(() => session.undo())
  expect(storedRoof(session.getCommittedProject())).toStrictEqual(original)
  expect(session.canUndo()).toBe(false)
}

function expectNothingChanged(session: EditorSession, original: Roof): void {
  expect(storedRoof(session.getProject())).toStrictEqual(original)
  expect(storedRoof(session.getCommittedProject())).toStrictEqual(original)
  expect(session.canUndo()).toBe(false)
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
  return renderElementInspector(roofEditor, { project, element: ROOF_REF, activeFloorId: 'upper' })
}

function roofWithPlate(plateHeight: number): Roof {
  return sampleRoof({}, { plateHeight })
}

describe('Roof inspector plate height', () => {
  it('shows the wall height of the floor in "Plate height" for a roof with no stored plate height', () => {
    renderRoof(sampleRoofWithoutPlateHeight())

    expect(screen.getByLabelText('Plate height')).toHaveValue(metersText(WALL_HEIGHT_MM))
  })

  it('stores the plate height when a height is committed, in one undo step', async () => {
    const { session } = renderRoof(sampleRoof())
    const user = userEvent.setup()
    const input = screen.getByLabelText('Plate height')

    await user.clear(input)
    await user.type(input, `${metersText(NEW_PLATE_HEIGHT_MM)}{Enter}`)

    expectOneStep(session, sampleRoof(), {
      ...sampleRoof(),
      plateHeight: NEW_PLATE_HEIGHT_MM,
    })
  })

  it('stores the roof with no plate height key when "Use wall height" is pressed', async () => {
    const { session } = renderRoof(sampleRoof())
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Use wall height' }))

    expect('plateHeight' in storedRoof(session.getCommittedProject())!).toBe(false)
    expectOneStep(session, sampleRoof(), sampleRoofWithoutPlateHeight())
  })

  it('changes nothing when focus passes through "Plate height" of a roof with no stored plate height', async () => {
    const { session } = renderRoof(sampleRoofWithoutPlateHeight())
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Plate height'))
    await user.tab()

    expectNothingChanged(session, sampleRoofWithoutPlateHeight())
  })

  it('changes nothing and keeps "Use wall height" disabled when focus passes through "Plate height" at the default ceiling height in an imperial project', async () => {
    const { session } = renderImperialAtDefaultCeiling(sampleRoofWithoutPlateHeight())
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Plate height'))
    await user.tab()

    expectNothingChanged(session, sampleRoofWithoutPlateHeight())
    expect(screen.getByRole('button', { name: 'Use wall height' })).toBeDisabled()
  })

  it('marks "Plate height" invalid and leaves the roof as it was for a plate height the rule refuses', async () => {
    const { session } = renderRoof(sampleRoof())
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
    renderRoof(sampleRoofWithoutPlateHeight())

    expect(screen.getByRole('button', { name: 'Use wall height' })).toBeDisabled()
  })
})

describe('Roof inspector low plate notice', () => {
  it('shows a notice with a status role when the plate height is below the wall height of the floor', () => {
    renderRoof(roofWithPlate(LOW_PLATE_HEIGHT_MM))

    expect(screen.getByRole('status')).toHaveTextContent(LOW_PLATE_NOTICE)
  })

  it.each([
    ['equal to', WALL_HEIGHT_MM],
    ['above', HIGH_PLATE_HEIGHT_MM],
  ])('shows no notice for a plate %s the wall height', (_relation, plateHeight) => {
    renderRoof(roofWithPlate(plateHeight))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(LOW_PLATE_NOTICE)).not.toBeInTheDocument()
  })
})
