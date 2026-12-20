import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  CHIMNEY_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  type Chimney,
  type Project,
} from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { chimneyEditor } from './chimney-editor'

afterEach(cleanup)

const CHIMNEY_ID = 'c1'
const CHIMNEY_REF = { kind: CHIMNEY_KIND_ID, id: CHIMNEY_ID }
const QUARTER_TURN_RADIANS = Math.PI / 2
const FORTY_FIVE_DEGREES_IN_RADIANS = Math.PI / 4
const WIDTH_RULE_SENTENCE = 'Chimney width and depth must be greater than zero'
const NO_ROOF_NOTICE = 'A chimney with no roof over it'

function stack(): Chimney {
  return createChimney({
    id: CHIMNEY_ID,
    position: { x: 2000, y: 1500 },
    width: 800,
    depth: 600,
    rotation: QUARTER_TURN_RADIANS,
    baseFloorId: 'ground',
    heightAboveRoof: 1000,
  })
}

function projectWith(chimneys: Chimney[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground' }), createFloor('Upper', { id: 'upper' })]
  project.chimneys = chimneys
  return project
}

function underRoof(project: Project): Project {
  const [ground, ...others] = project.floors
  return { ...project, floors: [{ ...ground!, roofs: [sampleRoof()] }, ...others] }
}

function renderStack() {
  return renderElementInspector(chimneyEditor, {
    project: projectWith([stack()]),
    element: CHIMNEY_REF,
  })
}

describe('Chimney editor inspector section', () => {
  it('shows "Width", "Depth", "Angle (deg)", and "Height above roof" with the values of the stack', () => {
    renderStack()

    expect(screen.getByLabelText('Width')).toHaveValue('0.8')
    expect(screen.getByLabelText('Depth')).toHaveValue('0.6')
    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
    expect(screen.getByLabelText('Height above roof')).toHaveValue('1')
  })

  it.each([
    { what: 'width', label: 'Width', entry: '1200 mm', changed: { width: 1200 } },
    { what: 'depth', label: 'Depth', entry: '900 mm', changed: { depth: 900 } },
    {
      what: 'angle',
      label: 'Angle (deg)',
      entry: '45',
      changed: { rotation: expect.closeTo(FORTY_FIVE_DEGREES_IN_RADIANS) },
    },
    {
      what: 'height above the roof',
      label: 'Height above roof',
      entry: '1500 mm',
      changed: { heightAboveRoof: 1500 },
    },
  ])('dispatches one change with the $what only when it is committed', async (entered) => {
    const user = userEvent.setup()
    const { session } = renderStack()

    const field = screen.getByLabelText(entered.label)
    await user.clear(field)
    await user.type(field, entered.entry)

    expect(session.getProject().chimneys).toEqual([stack()])

    await user.keyboard('{Enter}')

    expect(session.getProject().chimneys).toEqual([{ ...stack(), ...entered.changed }])
    act(() => session.undo())
    expect(session.getProject().chimneys).toEqual([stack()])
    expect(session.canUndo()).toBe(false)
  })

  it('dispatches nothing when focus passes through "Width" of a width the shown meters cannot hold', async () => {
    const user = userEvent.setup()
    const untidy = { ...stack(), width: 804.8 }
    const { session } = renderElementInspector(chimneyEditor, {
      project: projectWith([untidy]),
      element: CHIMNEY_REF,
    })

    await user.click(screen.getByLabelText('Width'))
    await user.tab()

    expect(session.canUndo()).toBe(false)
    expect(session.getProject().chimneys).toEqual([untidy])
  })

  it("shows the rule's sentence at the width field for a width of 0 and leaves the stack as it was", async () => {
    const user = userEvent.setup()
    const { session } = renderStack()

    const field = screen.getByLabelText('Width')
    await user.clear(field)
    await user.type(field, '0{Enter}')

    expect(screen.getByText(WIDTH_RULE_SENTENCE)).toBeInTheDocument()
    expect(session.getProject().chimneys).toEqual([stack()])
  })

  it('accepts a height above the roof of 0', async () => {
    const user = userEvent.setup()
    const { session } = renderStack()

    const field = screen.getByLabelText('Height above roof')
    await user.clear(field)
    await user.type(field, '0{Enter}')

    expect(session.getProject().chimneys?.[0]?.heightAboveRoof).toBe(0)
  })

  it('shows nothing when the project holds no stack with the id', () => {
    renderElementInspector(chimneyEditor, {
      project: projectWith([]),
      element: CHIMNEY_REF,
    })

    expect(screen.queryByLabelText('Width')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Height above roof')).not.toBeInTheDocument()
  })

  it('lists the floors by name under "Base floor", with the base floor of the stack chosen', () => {
    renderStack()

    const select = screen.getByRole('combobox', { name: 'Base floor' })
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Ground', 'Upper'])
    expect(select).toHaveValue('ground')
  })

  it('dispatches one change with the base floor only when another floor is chosen', async () => {
    const user = userEvent.setup()
    const { session } = renderStack()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Base floor' }), 'Upper')

    expect(session.getProject().chimneys).toEqual([{ ...stack(), baseFloorId: 'upper' }])
    act(() => session.undo())
    expect(session.getProject().chimneys).toEqual([stack()])
    expect(session.canUndo()).toBe(false)
  })

  it('dispatches nothing when the chosen floor is chosen again', async () => {
    const user = userEvent.setup()
    const { session } = renderStack()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Base floor' }), 'Ground')

    expect(session.canUndo()).toBe(false)
    expect(session.getProject().chimneys).toEqual([stack()])
  })

  it('shows a base floor that names no floor as "Floor not found" until a real floor is chosen', async () => {
    const user = userEvent.setup()
    const dangling = { ...stack(), baseFloorId: 'gone' }
    const { session } = renderElementInspector(chimneyEditor, {
      project: projectWith([dangling]),
      element: CHIMNEY_REF,
    })

    const select = screen.getByRole('combobox', { name: 'Base floor' })
    const notFound = within(select).getByRole('option', { name: 'Floor not found' })
    expect(notFound).toBeDisabled()
    expect(notFound).toHaveProperty('value', 'gone')
    expect(select).toHaveValue('gone')

    await user.selectOptions(select, 'Ground')

    expect(session.getProject().chimneys).toEqual([{ ...dangling, baseFloorId: 'ground' }])
    act(() => session.undo())
    expect(session.getProject().chimneys).toEqual([dangling])
    expect(session.canUndo()).toBe(false)
  })
})

describe('Chimney editor inspector notice', () => {
  it('shows "A chimney with no roof over it" with a status role when a node of the stack has no roof over it', () => {
    renderStack()

    expect(screen.getByRole('status')).toHaveTextContent(NO_ROOF_NOTICE)
  })

  it('shows no notice for a stack under a roof', () => {
    renderElementInspector(chimneyEditor, {
      project: underRoof(projectWith([stack()])),
      element: CHIMNEY_REF,
    })

    expect(screen.getByLabelText('Width')).toBeInTheDocument()
    expect(screen.queryByText(NO_ROOF_NOTICE)).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('leaves every field editable while the notice shows', () => {
    renderStack()

    expect(screen.getByText(NO_ROOF_NOTICE)).toBeInTheDocument()
    for (const label of ['Width', 'Depth', 'Angle (deg)', 'Height above roof']) {
      expect(screen.getByLabelText(label)).toBeEnabled()
    }
    expect(screen.getByRole('combobox', { name: 'Base floor' })).toBeEnabled()
  })
})

describe('Chimney editor inspector angle field', () => {
  it('shows the angle that an undo restores', async () => {
    const user = userEvent.setup()
    const { session } = renderStack()
    const field = screen.getByLabelText('Angle (deg)')
    await user.clear(field)
    await user.type(field, '45{Enter}')
    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('45')

    act(() => session.undo())

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  })
})

describe('Chimney editor inspector angle field for an entry it cannot read', () => {
  it.each(['4,5', '45abc', '1e3'])(
    'turns nothing and shows the hint with the invalid mark for %s',
    async (entry) => {
      const user = userEvent.setup()
      const { session } = renderStack()

      const field = screen.getByLabelText('Angle (deg)')
      await user.clear(field)
      await user.type(field, `${entry}{Enter}`)

      expect(session.canUndo()).toBe(false)
      expect(session.getProject().chimneys).toEqual([stack()])
      expect(screen.getByText('Enter an angle in degrees, such as 45')).toBeInTheDocument()
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveValue(entry)
    },
  )
})
