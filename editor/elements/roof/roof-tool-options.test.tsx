import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createSelectionStore,
} from '../../../bridge'
import { createEditorSession } from '../../../session/testing'
import { createEmptyProject, elementKey, ROOF_KIND_ID, type Point, type Roof } from '../../../core'
import { RoofToolOptions } from './roof-tool-options'
import { RoofToolShapeProvider } from './roof-tool-shape-provider'
import {
  armRoofTool,
  cantedBayWalls,
  coverStory,
  coverStoryButton,
  EAST_MM,
  lShapedWalls,
  mountRoofTool,
  NORTH_MM,
  openWalls,
  planNotice,
  WALL_THICKNESS_MM,
} from './roof-tool-test-support'

const PROJECT_OPTIONS = {
  name: 'House',
  period: 'victorian',
  units: 'metric',
  appVersion: '0.0.0',
} as const
const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const VICTORIAN_PITCH = 0.75
const VICTORIAN_OVERHANG_MM = 400
const L_SHAPED_ROOF_COUNT = 2

function sortedCorners(roof: Roof): Point[] {
  return roof.outline
    .map((edge) => edge.start)
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map(({ x, y }) => ({ x, y }))
}

describe('the Roof tool option "Cover this story"', () => {
  it('shows the button only while the Roof tool is active', async () => {
    mountRoofTool()
    expect(coverStoryButton()).toBeNull()

    await armRoofTool()
    expect(coverStoryButton()).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    expect(coverStoryButton()).toBeNull()
  })

  it('adds one roof of the period to the active floor, on the outer faces of the walls', async () => {
    const { roofs } = mountRoofTool()
    await armRoofTool()

    await coverStory()

    expect(roofs()).toHaveLength(1)
    const roof = roofs()[0]!
    expect(roof.pitch).toBe(VICTORIAN_PITCH)
    expect(roof.overhang).toBe(VICTORIAN_OVERHANG_MM)
    expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
    expect(sortedCorners(roof)).toEqual([
      { x: -HALF_WALL_MM, y: -HALF_WALL_MM },
      { x: -HALF_WALL_MM, y: NORTH_MM + HALF_WALL_MM },
      { x: EAST_MM + HALF_WALL_MM, y: -HALF_WALL_MM },
      { x: EAST_MM + HALF_WALL_MM, y: NORTH_MM + HALF_WALL_MM },
    ])
  })

  it('makes the roof one undo step', async () => {
    const { session, roofs } = mountRoofTool()
    await armRoofTool()
    expect(session.canUndo()).toBe(false)

    await coverStory()
    session.undo()

    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('adds two roofs to an L-shaped story in one undo step', async () => {
    const { session, roofs } = mountRoofTool({ walls: lShapedWalls() })
    await armRoofTool()

    await coverStory()
    expect(roofs()).toHaveLength(L_SHAPED_ROOF_COUNT)
    session.undo()

    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('selects the new roofs', async () => {
    const { selection, roofs } = mountRoofTool({ walls: lShapedWalls() })
    await armRoofTool()

    await coverStory()

    const expected = roofs().map((roof) => elementKey({ kind: ROOF_KIND_ID, id: roof.id }))
    expect(expected).toHaveLength(L_SHAPED_ROOF_COUNT)
    expect([...selection.getSelectedIds()].sort()).toEqual(expected.sort())
    expect(selection.getSelectedElements().every((ref) => ref.kind === ROOF_KIND_ID)).toBe(true)
  })

  it('leaves the Roof tool active', async () => {
    mountRoofTool()
    await armRoofTool()

    await coverStory()

    expect(screen.getByRole('radio', { name: 'Roof' })).toHaveAttribute('aria-checked', 'true')
    expect(coverStoryButton()).toBeInTheDocument()
  })

  it('refuses a second covering of the same story, with nothing dispatched', async () => {
    const { session, roofs } = mountRoofTool()
    await armRoofTool()
    await coverStory()

    await coverStory()

    expect(planNotice()).toBe('This story already has a roof')
    expect(roofs()).toHaveLength(1)
    session.undo()
    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('refuses a story with no rooms, with nothing dispatched', async () => {
    const { session, roofs } = mountRoofTool({ walls: openWalls() })
    await armRoofTool()

    await coverStory()

    expect(planNotice()).toBe('This story has no rooms to cover')
    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('refuses a story with a canted bay, with nothing dispatched', async () => {
    const { session, roofs } = mountRoofTool({ walls: cantedBayWalls() })
    await armRoofTool()

    await coverStory()

    expect(planNotice()).toBe('This story has a slanted side. Draw its roof by corners')
    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('dispatches nothing and does not throw when no floor is active', async () => {
    const { session, roofs } = mountRoofTool({ activeFloorId: null })
    await armRoofTool()

    await coverStory()

    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

function shapeRadio(name: 'Rectangle' | 'Corners'): HTMLElement {
  return within(screen.getByRole('radiogroup', { name: 'Shape' })).getByRole('radio', { name })
}

describe('the Roof tool option "Shape"', () => {
  it('offers Rectangle, chosen by default, and Corners', async () => {
    mountRoofTool()
    await armRoofTool()

    expect(shapeRadio('Rectangle')).toBeChecked()
    expect(shapeRadio('Corners')).not.toBeChecked()
  })

  it('checks Corners and unchecks Rectangle when Corners is chosen', async () => {
    mountRoofTool()
    await armRoofTool()

    await userEvent.click(shapeRadio('Corners'))

    expect(shapeRadio('Corners')).toBeChecked()
    expect(shapeRadio('Rectangle')).not.toBeChecked()
  })

  it('keeps Corners after the Roof tool is left and armed again', async () => {
    mountRoofTool()
    await armRoofTool()
    await userEvent.click(shapeRadio('Corners'))

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    await armRoofTool()

    expect(shapeRadio('Corners')).toBeChecked()
    expect(shapeRadio('Rectangle')).not.toBeChecked()
  })

  it('names its radio group with a visible legend reading Shape', async () => {
    mountRoofTool()
    await armRoofTool()

    const group = screen.getByRole('radiogroup', { name: 'Shape' })

    expect(group.querySelector('legend')).toHaveTextContent('Shape')
    expect(within(group).getAllByRole('radio')).toHaveLength(2)
  })

  it('keeps one panel when another panel chooses Corners', async () => {
    const session = createEditorSession(createEmptyProject(PROJECT_OPTIONS))
    const activeFloor = createActiveFloorStore('ground')
    const selection = createSelectionStore()
    const panel = (label: string) => (
      <section aria-label={label}>
        <RoofToolShapeProvider>
          <RoofToolOptions />
        </RoofToolShapeProvider>
      </section>
    )
    render(
      <EditorSessionProvider session={session}>
        <ActiveFloorProvider store={activeFloor}>
          <SelectionProvider store={selection}>
            {panel('First')}
            {panel('Second')}
          </SelectionProvider>
        </ActiveFloorProvider>
      </EditorSessionProvider>,
    )
    const radio = (panelLabel: string, name: string) =>
      within(screen.getByRole('region', { name: panelLabel })).getByRole('radio', { name })

    await userEvent.click(radio('Second', 'Corners'))

    expect(radio('Second', 'Corners')).toBeChecked()
    expect(radio('First', 'Rectangle')).toBeChecked()
    expect(radio('First', 'Corners')).not.toBeChecked()
  })
})
