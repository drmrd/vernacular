import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ownSurfacePaint,
  resolveSurfacePaint,
  roomSurfaceKey,
  solidTreatment,
  type Color,
  type Project,
} from '../../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import {
  ALL_ROOMS,
  OTHER_PALETTE_COLOR,
  PALETTE_COLOR,
} from '../../plan/room-finish-section-fixtures-test-support'
import { button, chosenIn } from '../../plan/room-finish-section-test-support'
import { renderInspectorOn } from '../../shell/inspector-test-support'

afterEach(cleanup)

const SAME_AS_ALL_ROOMS = 'Same as all rooms'
const STORY_KEY = 'floor:g'

function matte({ color }: { color: Color }) {
  return solidTreatment(color, 'matte')
}

function leftRoomRef(project: Readonly<Project>) {
  return elementRefOf(roomNodeAt(project, LEFT_POINT).id)
}

/** The inspector over a live session with the left room selected, and the paint target following. */
function renderWithLeftRoomSelected(project: Project = twoRoomProject()) {
  const user = userEvent.setup()
  const rendered = renderInspectorOn(project, { followsPaintTarget: true })
  act(() => {
    rendered.selection.select(leftRoomRef(project))
  })
  const current = () => rendered.session.getProject()
  return { ...rendered, user, current }
}

function onlyRoomKey(project: Readonly<Project>, kind: 'room-floor' | 'room-ceiling') {
  return roomSurfaceKey(kind, project.roomRecords?.[0]?.id ?? '')
}

function expectChosen(name: string) {
  expect(button(name)).toHaveAttribute('aria-pressed', 'true')
}

describe('Room inspector finish over a session', () => {
  it('keeps "This room" through the first color, and a second pick changes its entry', async () => {
    const { user, current } = renderWithLeftRoomSelected()
    const first = button(PALETTE_COLOR.name)
    const second = button(OTHER_PALETTE_COLOR.name)

    await user.click(first)

    expect(chosenIn('Applies to')).toBe('This room')
    expectChosen(PALETTE_COLOR.name)
    expect(current().roomRecords).toHaveLength(1)
    const key = onlyRoomKey(current(), 'room-floor')
    expect(current().paint).toEqual({ [key]: matte(PALETTE_COLOR) })

    await user.click(second)

    expectChosen(OTHER_PALETTE_COLOR.name)
    expect(current().roomRecords).toHaveLength(1)
    expect(current().paint).toEqual({ [key]: matte(OTHER_PALETTE_COLOR) })
    const rightFloor = roomSurfaceAt(current(), RIGHT_POINT)
    expect(resolveSurfacePaint(current(), rightFloor)).toBeUndefined()
  })

  it('keeps "Ceiling" chosen through the first color of the ceiling', async () => {
    const { user, current } = renderWithLeftRoomSelected()
    await user.click(button('Ceiling'))

    await user.click(button(PALETTE_COLOR.name))

    expect(chosenIn('Surface')).toBe('Ceiling')
    const key = onlyRoomKey(current(), 'room-ceiling')
    expect(current().paint).toEqual({ [key]: matte(PALETTE_COLOR) })
  })

  it('finishes the story when "All rooms" is chosen before the room gets a name', async () => {
    const { user, current } = renderWithLeftRoomSelected()
    await user.click(button(ALL_ROOMS))
    await user.type(screen.getByLabelText('Name'), 'Parlor{Enter}')

    await user.click(button(PALETTE_COLOR.name))

    expect(chosenIn('Applies to')).toBe(ALL_ROOMS)
    expect(current().paint).toEqual({ [STORY_KEY]: matte(PALETTE_COLOR) })
    expect(ownSurfacePaint(current(), roomSurfaceAt(current(), LEFT_POINT))).toBeUndefined()
  })

  it('returns the room to the color of its story, and one undo brings its own back', async () => {
    const story = { [STORY_KEY]: matte(PALETTE_COLOR) }
    const project = { ...twoRoomProject(), paint: story }
    const { user, current, session, selection } = renderWithLeftRoomSelected(project)
    await user.click(button(OTHER_PALETTE_COLOR.name))

    await user.click(button(SAME_AS_ALL_ROOMS))

    expect(current().roomRecords ?? []).toEqual([])
    expect(current().paint).toEqual(story)
    expect(selection.getSelectedElements()).toEqual([leftRoomRef(current())])
    expect(chosenIn('Applies to')).toBe('This room')
    expectChosen(PALETTE_COLOR.name)
    expect(screen.queryByRole('button', { name: SAME_AS_ALL_ROOMS })).not.toBeInTheDocument()

    act(() => {
      session.undo()
    })

    expect(selection.getSelectedElements()).toEqual([leftRoomRef(current())])
    expectChosen(OTHER_PALETTE_COLOR.name)
    expect(button(SAME_AS_ALL_ROOMS)).toBeInTheDocument()
  })

  it('leaves the room selected and "This room" chosen when the first color is undone', async () => {
    const { user, current, session, selection } = renderWithLeftRoomSelected()
    await user.click(button(PALETTE_COLOR.name))

    act(() => {
      session.undo()
    })

    expect(current().roomRecords ?? []).toEqual([])
    expect(selection.getSelectedElements()).toEqual([leftRoomRef(current())])
    expect(chosenIn('Applies to')).toBe('This room')
  })
})
