import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  builtinInteriorWallCoverings,
  exteriorRegionRef,
  getEntry,
  roomSurfaceKey,
  setRoomPurpose,
  solidTreatment,
  surfaceKey,
  treatmentForPattern,
  type Project,
  type SurfaceRef,
} from '../../../core'
import { houseFloor, houseProject, southBay } from '../../../core/bay/bay-house-test-support'
import {
  LEFT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  PARLOR_RECORD_ID,
  UPPER_FLOOR_ID,
} from '../../../core/commands/testing/room-record-fixtures'
import { ALL_ROOMS, PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button, chosenIn } from '../../plan/room-finish-section-test-support'
import {
  houseWithGableOverInnerWall,
  renderWithRoomSelected,
} from './room-inspector-walls-test-support'

afterEach(cleanup)

const SAME_AS_ALL_ROOMS = 'Same as all rooms'
const RESET = 'Reset them'
const ONE_KEEPS = '1 wall face keeps its own finish.'
const COLOR = solidTreatment(PALETTE_COLOR.color, 'matte')

const faceOf = (wall: string, side: 'left' | 'right' = 'left'): SurfaceRef => ({
  kind: 'wall-face',
  wallId: `${GROUND_FLOOR_ID}-${wall}`,
  side,
})
const keyOf = (wall: string, side?: 'left' | 'right') => surfaceKey(faceOf(wall, side))
const UPSTAIRS_KEY = surfaceKey({
  kind: 'wall-face',
  wallId: `${UPPER_FLOOR_ID}-west`,
  side: 'left',
})

/** Two faces toward the left room, one toward the right, one weather side, and one face upstairs. */
const OWN_FACES = {
  [keyOf('west')]: COLOR,
  [keyOf('partition')]: COLOR,
  [keyOf('east')]: COLOR,
  [keyOf('west', 'right')]: COLOR,
  [UPSTAIRS_KEY]: COLOR,
}

function paintedProject(paint: Project['paint']): Project {
  return { ...twoRoomProject(), paint: structuredClone(paint ?? {}) }
}

/** The inspector with the room selected and its walls chosen for "This room". */
async function renderOnWalls(project: Project) {
  const user = userEvent.setup()
  const rendered = renderWithRoomSelected(project)
  await user.click(button('Walls'))
  return { ...rendered, user }
}

describe('a covering chosen for the walls of one room', () => {
  const striped = getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!

  async function paperTheRoom() {
    const rendered = await renderOnWalls(twoRoomProject())
    const coverings = within(screen.getByRole('group', { name: 'Wall covering' }))
    await rendered.user.click(coverings.getByRole('radio', { name: striped.name }))
    return rendered
  }

  it('is stored once, for a new record, and the walls of the room stay chosen', async () => {
    const { current } = await paperTheRoom()

    expect(current().roomRecords).toHaveLength(1)
    const recordId = current().roomRecords?.[0]?.id ?? ''
    expect(current().paint).toEqual({
      [roomSurfaceKey('room-walls', recordId)]: treatmentForPattern(striped),
    })
    expect(chosenIn('Applies to')).toBe('This room')
    expect(chosenIn('Surface')).toBe('Walls')
  })

  it('goes away with its record on "Same as all rooms", which hands on the focus', async () => {
    const { current, user } = await paperTheRoom()

    await user.click(button(SAME_AS_ALL_ROOMS))

    expect(current().paint ?? {}).toEqual({})
    expect(current().roomRecords ?? []).toEqual([])
    expect(screen.queryByRole('button', { name: SAME_AS_ALL_ROOMS })).not.toBeInTheDocument()
    expect(button('This room')).toHaveFocus()
  })
})

describe('"Reset them" in the inspector of a room', () => {
  it.each([
    {
      scope: 'This room',
      line: '2 wall faces keep their own finish.',
      kept: [keyOf('east'), keyOf('west', 'right'), UPSTAIRS_KEY],
    },
    {
      scope: ALL_ROOMS,
      line: '3 wall faces keep their own finish.',
      kept: [keyOf('west', 'right'), UPSTAIRS_KEY],
    },
  ])('takes off the faces of "$scope" in one undo step', async ({ scope, line, kept }) => {
    const { current, session, user } = await renderOnWalls(paintedProject(OWN_FACES))
    await user.click(button(scope))
    expect(screen.getByText(line)).toBeInTheDocument()

    await user.click(button(RESET))

    expect(Object.keys(current().paint ?? {}).sort()).toEqual([...kept].sort())
    expect(screen.queryByRole('button', { name: RESET })).not.toBeInTheDocument()
    expect(button(scope)).toHaveFocus()

    act(() => {
      session.undo()
    })

    expect(current().paint).toEqual(OWN_FACES)
    expect(session.canUndo()).toBe(false)
  })

  it('counts a side that runs along two rooms once, for each of its scopes', async () => {
    const { user } = await renderOnWalls(paintedProject({ [keyOf('south')]: COLOR }))
    expect(screen.getByText(ONE_KEEPS)).toBeInTheDocument()

    await user.click(button(ALL_ROOMS))

    expect(screen.getByText(ONE_KEEPS)).toBeInTheDocument()
  })

  it.each([
    {
      where: 'beside a bay',
      house: houseProject(houseFloor([southBay()])),
      wallId: 'south',
      scope: 'This room',
    },
    {
      where: 'on a gable over an inner wall',
      house: houseWithGableOverInnerWall(),
      wallId: 'middle',
      scope: ALL_ROOMS,
    },
  ])('keeps the color $where as the cladding of the wall', async ({ house, wallId, scope }) => {
    const side: SurfaceRef = { kind: 'wall-face', wallId, side: 'right' }
    const before = { [surfaceKey(side)]: COLOR }
    const painted = { ...house, paint: structuredClone(before) }
    const { current, session, user } = await renderOnWalls(painted)
    await user.click(button(scope))
    expect(screen.getByText(ONE_KEEPS)).toBeInTheDocument()

    await user.click(button(RESET))

    expect(current().paint).toEqual({
      [surfaceKey(exteriorRegionRef(wallId, 'right'))]: COLOR,
    })

    act(() => {
      session.undo()
    })

    expect(current().paint).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

describe('the inspector of a room open to the sky', () => {
  it('offers its floor and ceiling and no walls', () => {
    const project = twoRoomProject()
    const roomId = roomNodeAt(project, LEFT_POINT).id
    dispatcherFor(project).dispatch(
      setRoomPurpose({ roomId, recordId: PARLOR_RECORD_ID }, 'courtyard'),
    )

    renderWithRoomSelected(project)

    expect(button('Floor')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Walls' })).not.toBeInTheDocument()
  })
})
