import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { nodesOf } from '../../../core/scene/nodes-of'
import { porchKind } from '../../../core/scene/porch-kind'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { deriveSceneGraph, type Porch, type PorchSteps, type UnitSystem } from '../../../core'
import { typeInto } from '../field-entry-test-support'
import {
  GRADE_WITH_RISERS_MM,
  projectWithPorches,
  renderPorch,
  storedPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const MM_PER_FOOT = 304.8
const CHEEK_WALL_THICKNESS = 'Cheek wall thickness'
const NARROWED_NOTE = 'Each wall takes at most a quarter of the width of the steps'

/** The sample porch with a stone flight four feet wide with treads one foot deep. */
function stonePorch(changes: Partial<PorchSteps> = {}): Porch {
  const porch = samplePorch()
  const size = { width: 4 * MM_PER_FOOT, treadDepth: MM_PER_FOOT }
  return {
    ...porch,
    steps: porch.steps.map((flight) => ({ ...flight, ...size, material: 'stone', ...changes })),
  }
}

function renderInFeet(porch: Porch) {
  return renderPorch(porch, { units: 'imperial', gradeElevation: GRADE_WITH_RISERS_MM })
}

const flightGroup = () => within(screen.getByRole('group', { name: 'South steps' }))

function flightDrawnIn(units: UnitSystem) {
  const project = projectWithPorches([stonePorch()], {
    units,
    gradeElevation: GRADE_WITH_RISERS_MM,
  })
  const [node] = nodesOf(deriveSceneGraph(project), porchKind)
  return node?.flights[0]
}

describe('stone steps in a project in feet', () => {
  it('are drawn as they are in a project in meters', () => {
    const drawn = flightDrawnIn('imperial')

    expect(drawn?.treads.length).toBeGreaterThan(0)
    expect(drawn?.treads.every(({ slab }) => slab !== undefined)).toBe(true)
    expect(drawn).toEqual(flightDrawnIn('metric'))
  })

  it('show the width and the depth of a tread in feet', () => {
    renderInFeet(stonePorch())

    expect(flightGroup().getByLabelText('Width')).toHaveValue('4')
    expect(flightGroup().getByLabelText('Tread depth')).toHaveValue('1')
  })

  it('keep the size of a wood flight when its material changes to stone', async () => {
    const { session } = renderInFeet(stonePorch({ material: 'wood' }))

    const material = flightGroup().getByRole('combobox', { name: 'Material' })
    await userEvent.setup().selectOptions(material, 'Stone')

    expect(storedPorch(session)).toEqual(stonePorch())
  })

  it('take cheek walls of 200 mm, shown in feet, and store a thickness typed in feet', async () => {
    const { session } = renderInFeet(stonePorch())
    await userEvent.setup().click(flightGroup().getByRole('checkbox', { name: 'Cheek walls' }))
    const thickness = flightGroup().getByLabelText(CHEEK_WALL_THICKNESS)
    expect(thickness).toHaveValue('0.656')

    await typeInto(CHEEK_WALL_THICKNESS, '0.5')

    const [flight] = storedPorch(session)?.steps ?? []
    expect(flight?.cheekWalls?.thickness).toBeCloseTo(MM_PER_FOOT / 2)
    expect(flight?.cheekWalls?.height).toBe(200)
  })

  it('say that a wall is narrowed only when it is thicker than a quarter of the width', async () => {
    renderInFeet(stonePorch({ cheekWalls: { top: 'sloped', height: 200, thickness: 200 } }))
    const thickness = flightGroup().getByLabelText(CHEEK_WALL_THICKNESS)

    await typeInto(CHEEK_WALL_THICKNESS, '1')
    expect(thickness).not.toHaveAccessibleDescription()

    await typeInto(CHEEK_WALL_THICKNESS, '1.1')
    expect(thickness).toHaveAccessibleDescription(NARROWED_NOTE)
  })
})
