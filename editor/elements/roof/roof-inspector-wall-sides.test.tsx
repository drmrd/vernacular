import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ROOF_KIND_ID } from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'
import { RoofWallSides } from './roof-wall-sides'
import {
  drawByCorners,
  chooseShape,
  GROUND_FLOOR_ID,
  mountRoofToolOver,
} from './roof-tool-sides-test-support'
import {
  BAY_CORNERS,
  HOUSE_CORNERS,
  LAST_EAVE_REASON,
  WING_CORNERS,
  pressedForms,
  projectWithRoof,
  renderWallSides,
  roofOfKinds,
  sideCheckbox,
  sideCheckboxes,
  storedKinds,
  wallSidesGroup,
} from './roof-wall-sides-test-support'

afterEach(cleanup)

const BACK_AGAINST_THE_WALL = ['eave', 'eave', 'eave', 'abutting'] as const
const ALL_EAVES = ['eave', 'eave', 'eave', 'eave'] as const
const HALF_TURN = Math.PI

function expectNames(names: readonly string[]): void {
  const boxes = sideCheckboxes()
  expect(boxes).toHaveLength(names.length)
  names.forEach((name, index) => expect(boxes[index]).toHaveAccessibleName(name))
}

function checkedStates(): boolean[] {
  return sideCheckboxes().map((box) => (box as HTMLInputElement).checked)
}

describe('the "Against a wall" group of the roof inspector', () => {
  it('lists one checkbox for each side, named for the compass point it faces, in outline order', () => {
    renderWallSides(projectWithRoof(roofOfKinds(BAY_CORNERS, ALL_EAVES)))

    expect(wallSidesGroup()).toBeInTheDocument()
    expectNames(['Southwest side', 'South side', 'Southeast side', 'North side'])
  })

  it('numbers the sides that face the same compass point by their place in the outline', () => {
    const kinds = ['eave', 'eave', 'eave', 'eave', 'eave'] as const

    renderWallSides(projectWithRoof(roofOfKinds(HOUSE_CORNERS, kinds)))

    expectNames(['South side', 'East side', 'North side 1', 'North side 2', 'West side'])
  })

  it('names the sides by the site north bearing', () => {
    const roof = roofOfKinds(BAY_CORNERS, ALL_EAVES)

    renderWallSides(projectWithRoof(roof, HALF_TURN))

    expectNames(['Northeast side', 'North side', 'Northwest side', 'South side'])
  })

  it('checks only the side that is against a wall', () => {
    renderWallSides(projectWithRoof(roofOfKinds(BAY_CORNERS, BACK_AGAINST_THE_WALL)))

    expect(checkedStates()).toEqual([false, false, false, true])
    expect(sideCheckbox('North side')).toBeChecked()
  })

  it('makes a side an eave in one undo step when its checked box is unchecked', async () => {
    const { session } = renderWallSides(
      projectWithRoof(roofOfKinds(BAY_CORNERS, BACK_AGAINST_THE_WALL)),
    )

    await userEvent.click(sideCheckbox('North side'))

    expect(storedKinds(session.getProject())).toEqual(ALL_EAVES)
    expect(sideCheckbox('North side')).not.toBeChecked()
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(BACK_AGAINST_THE_WALL)
    expect(session.canUndo()).toBe(false)
  })

  it('makes a side abut in one undo step when its box is checked, and the form stays a hip', async () => {
    const { session } = renderWallSides(projectWithRoof(roofOfKinds(BAY_CORNERS, ALL_EAVES)))

    await userEvent.click(sideCheckbox('South side'))

    expect(storedKinds(session.getProject())).toEqual(['eave', 'abutting', 'eave', 'eave'])
    expect(sideCheckbox('South side')).toBeChecked()
    expect(pressedForms()).toEqual(['Hip'])
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(ALL_EAVES)
    expect(session.canUndo()).toBe(false)
  })
})

describe('the focus on an "Against a wall" box', () => {
  it('stays on the box after Space changes it', async () => {
    renderWallSides(projectWithRoof(roofOfKinds(BAY_CORNERS, BACK_AGAINST_THE_WALL)))
    act(() => sideCheckbox('North side').focus())

    await userEvent.keyboard(' ')

    expect(sideCheckbox('North side')).not.toBeChecked()
    expect(sideCheckbox('North side')).toHaveFocus()
  })
})

describe('the "Against a wall" box of the only eave left', () => {
  const shedKinds = ['eave', 'abutting', 'abutting', 'abutting'] as const

  it('is unavailable, stays in the tab order, and gives its reason', () => {
    renderWallSides(projectWithRoof(roofOfKinds(WING_CORNERS, shedKinds)))

    const box = sideCheckbox('South side')
    expect(box).toHaveAttribute('aria-disabled', 'true')
    expect(box).not.toHaveAttribute('disabled')
    expect(box).not.toHaveAttribute('tabindex', '-1')
    expect(box).toHaveAccessibleDescription(LAST_EAVE_REASON)
  })

  it('leaves the project and the undo history alone when it is pressed', async () => {
    const { session } = renderWallSides(projectWithRoof(roofOfKinds(WING_CORNERS, shedKinds)))

    await userEvent.click(sideCheckbox('South side'))

    expect(storedKinds(session.getProject())).toEqual(shedKinds)
    expect(session.canUndo()).toBe(false)
    expect(sideCheckbox('South side')).not.toBeChecked()
  })

  it('gives its reason the hint look of the other notes of the inspector', () => {
    renderWallSides(projectWithRoof(roofOfKinds(WING_CORNERS, shedKinds)))

    expect(screen.getByText(LAST_EAVE_REASON)).toHaveClass('ds-field__hint')
  })

  it('sends no command when it is pressed', async () => {
    const roof = roofOfKinds(WING_CORNERS, shedKinds)
    const dispatch = vi.fn()
    render(
      <RoofWallSides
        roof={roof}
        floorId={GROUND_FLOOR_ID}
        project={projectWithRoof(roof)}
        dispatch={dispatch}
      />,
    )

    await userEvent.click(sideCheckbox('South side'))

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('leaves the boxes of the sides against a wall available', () => {
    renderWallSides(projectWithRoof(roofOfKinds(WING_CORNERS, shedKinds)))

    for (const name of ['East side', 'North side', 'West side']) {
      expect(sideCheckbox(name)).toBeChecked()
      expect(sideCheckbox(name)).not.toHaveAttribute('aria-disabled')
    }
  })

  it('becomes available once another side is made an eave', async () => {
    renderWallSides(projectWithRoof(roofOfKinds(WING_CORNERS, shedKinds)))

    await userEvent.click(sideCheckbox('East side'))

    expect(sideCheckbox('South side')).not.toHaveAttribute('aria-disabled')
    expect(sideCheckbox('East side')).not.toBeChecked()
  })
})

describe('the "Against a wall" group over a roof the Roof tool placed', () => {
  it('shows the side that the tool set against the wall as checked', async () => {
    const mounted = await mountRoofToolOver()
    await chooseShape('Corners')
    drawByCorners(mounted, BAY_CORNERS)
    const roof = mounted.roofsOn(GROUND_FLOOR_ID)[0]!

    renderElementInspector(roofEditor, {
      project: mounted.session.getProject(),
      element: { kind: ROOF_KIND_ID, id: roof.id },
      activeFloorId: GROUND_FLOOR_ID,
    })

    expect(checkedStates()).toEqual([false, false, false, true])
  })
})
