import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorSession } from '../../../bridge'
import {
  MAXIMUM_ROOF_OVERHANG_MM,
  ROOF_KIND_ID,
  checkedRoof,
  createEmptyProject,
  createFloor,
  type Project,
  type Roof,
} from '../../../core'
import {
  SAMPLE_OVERHANG_MM,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SAMPLE_RAKE_OVERHANG_MM,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from '../../../core/roof/roof-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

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

/** The roof as typing left it: what the session commits, and that one undo gives all of it back. */
function expectOneStep(session: EditorSession, original: Roof, stored: Roof): void {
  expect(storedRoof(session.getCommittedProject())).toStrictEqual(stored)
  act(() => session.undo())
  expect(storedRoof(session.getCommittedProject())).toStrictEqual(original)
  expect(session.canUndo()).toBe(false)
}

describe('Roof inspector overhang changes in the stored roof', () => {
  it('stores the overhang and changes nothing else of the roof, in one undo step', async () => {
    const { session } = renderRoof(sampleRoof())

    await enterLength('Overhang', NEW_OVERHANG_MM)

    expectOneStep(session, sampleRoof(), { ...sampleRoof(), overhang: NEW_OVERHANG_MM })
  })

  it('stores a committed pitch and changes nothing else of the roof, in one undo step', async () => {
    const { session } = renderRoof(sampleRoof())
    const user = userEvent.setup()
    const input = screen.getByLabelText('Pitch')

    await user.clear(input)
    await user.type(input, `${NEW_PITCH_DEGREES}{Enter}`)

    expectOneStep(session, sampleRoof(), { ...sampleRoof(), pitch: NEW_PITCH })
  })

  it('stores no plate height when the roof has none stored', async () => {
    const { session } = renderRoof(sampleRoofWithoutPlateHeight())

    await enterLength('Overhang', NEW_OVERHANG_MM)

    expectOneStep(session, sampleRoofWithoutPlateHeight(), {
      ...sampleRoofWithoutPlateHeight(),
      overhang: NEW_OVERHANG_MM,
    })
  })
})
