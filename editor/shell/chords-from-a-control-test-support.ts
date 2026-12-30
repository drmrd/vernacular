import { act, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { addWall, createOpening, createUnderlay, placeOpening, placeUnderlay } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { renderEditorShell, type RenderEditorShellOptions } from './editor-shell-test-support'

/** Set-up of the tests of a chord that is pressed while a control has the focus. */

const GROUND = 'g'
/** Far enough from the middle of the plan to stay clear of a wall run made with the keyboard. */
const DOOR_WALL_Y_MM = 5000
const DOOR_WALL_LENGTH_MM = 4000

/** The whole shell over a floor with one invented wall that has one single door in it. */
export function renderShellWithDoor(options: RenderEditorShellOptions = {}) {
  const shell = renderEditorShell(options)
  const { session, selection } = shell
  act(() => {
    const start = { x: 0, y: DOOR_WALL_Y_MM }
    session.dispatch(addWall(GROUND, start, { x: DOOR_WALL_LENGTH_MM, y: DOOR_WALL_Y_MM }))
    const wall = session.getProject().floors[0]!.walls.at(-1)!
    const door = createOpening({
      id: 'door',
      type: 'single-swing-door',
      hostWallId: wall.id,
      position: DOOR_WALL_LENGTH_MM / 2,
      width: 813,
      height: 2032,
      sillHeight: 0,
    })
    session.dispatch(placeOpening(GROUND, door))
  })
  const selectDoor = () => act(() => selection.setSelection([elementRefOf('opening:door')]))
  const doorType = () => session.getProject().floors[0]!.openings[0]?.type
  return { ...shell, user: userEvent.setup(), selectDoor, doorType }
}

export function focus(control: HTMLElement): void {
  act(() => control.focus())
}

/** Takes the focus off the controls, so that the next key is for the plan. */
export function leaveTheControls(): void {
  act(() => (document.activeElement as HTMLElement).blur())
}

export function openingTypeList(): HTMLSelectElement {
  return screen.getByLabelText<HTMLSelectElement>('Opening type')
}

/** Picks the second door of the list, with the focus staying on the list. */
export async function pickAnotherDoor(user: UserEvent): Promise<string> {
  const list = openingTypeList()
  const doors = within(list).getByRole('group', { name: 'Doors' })
  const other = within(doors).getAllByRole<HTMLOptionElement>('option')[1]!
  focus(list)
  await user.selectOptions(list, other)
  return other.value
}

export async function pickTool(user: UserEvent, name: RegExp): Promise<void> {
  const tools = screen.getByRole('navigation', { name: /tools/i })
  await user.click(within(tools).getByRole('radio', { name }))
}

/** Opens the Underlay flyout over one placed image and puts the focus on its opacity slider. */
export async function focusOpacitySlider() {
  const shell = renderEditorShell()
  const image = { scope: 'project', contentHash: 'sha256-sketch' } as const
  act(() => {
    shell.session.dispatch(
      placeUnderlay(GROUND, createUnderlay({ image, width: 400, height: 400 })),
    )
  })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Underlay' }))
  const slider = within(screen.getByRole('menu')).getByRole('slider')
  focus(slider)
  const opacity = () => shell.session.getProject().floors[0]!.underlays[0]!.opacity
  return { ...shell, user, slider, opacity }
}
