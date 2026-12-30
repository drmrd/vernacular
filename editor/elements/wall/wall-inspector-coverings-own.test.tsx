import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { exteriorRegionRef, solidTreatment, surfaceKey, type Project } from '../../../core'
import { houseFloor, houseProject, southBay } from '../../../core/bay/bay-house-test-support'
import { LEFT_POINT, twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { claddingOf, DISTINCT_COLORS } from '../../paint/cladding-values-fixtures-test-support'
import {
  ALL_WALLS,
  FOLLOWS_ITS_ROOM,
  KEEPS_ITS_OWN,
  ROOMS_DIFFER,
  RUNS_ALONG_TWO_ROOMS,
  THIS_WALL,
  coveringOf,
  coveringOption,
  painted,
  sameAsTheRoom,
  sameAsTheRoomButton,
  statusLine,
  wallsOfRoomAt,
} from '../../plan/indoor-wall-test-support'
import {
  option,
  pressedScope,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import {
  LEFT_SIDE,
  chips,
  inspectPartition,
  pressedChips,
} from './wall-inspector-coverings-test-support'
import { inspect, whole } from './wall-inspector-live-test-support'

afterEach(cleanup)

const [ROOM, SIDE, OTHER] = DISTINCT_COLORS as [
  (typeof DISTINCT_COLORS)[number],
  (typeof DISTINCT_COLORS)[number],
  (typeof DISTINCT_COLORS)[number],
]
const SIDE_FINISH = solidTreatment(SIDE.color, 'matte')

const paperedRoom = (project: Project) =>
  painted(project, [wallsOfRoomAt(LEFT_POINT), coveringOf('striped-wallpaper')])

/** The partition under its A letter, which a click starts on the surface of its side. */
async function renderUnderA(project: Project) {
  const user = userEvent.setup()
  const rendered = inspectPartition(project)
  await user.click(option('A'))
  return { ...rendered, user }
}

describe('a side of a wall with a finish of its own', () => {
  const project = () => painted(paperedRoom(twoRoomProject()), [() => LEFT_SIDE, SIDE_FINISH])

  it('starts on "This wall" and follows its room again on "Same as the room"', async () => {
    const before = project()
    const { session, paint, user } = await renderUnderA(before)
    expect(pressedScope()).toEqual([THIS_WALL])

    await user.click(sameAsTheRoomButton())

    expect(paint()).toEqual(withoutSide(before))
    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(sameAsTheRoom()).not.toBeInTheDocument()
    expect(scopeOption(ALL_WALLS)).toHaveFocus()

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual(before.paint)
    expect(session.canUndo()).toBe(false)
  })

  it('says under "All walls of the room" that it keeps its own, with the same button', async () => {
    const before = project()
    const { paint, user } = await renderUnderA(before)

    await user.click(scopeOption(ALL_WALLS))

    expect(statusLine(KEEPS_ITS_OWN)).not.toBeNull()
    expect(coveringOption('Striped wallpaper')).toBeChecked()

    await user.click(sameAsTheRoomButton())

    expect(paint()).toEqual(withoutSide(before))
    expect(screen.queryByText(KEEPS_ITS_OWN)).not.toBeInTheDocument()
    expect(scopeOption(ALL_WALLS)).toHaveFocus()
  })
})

/** The paint of the project with no entry for the left side of the partition. */
function withoutSide(project: Project): Project['paint'] {
  const key = surfaceKey(LEFT_SIDE)
  return Object.fromEntries(Object.entries(project.paint ?? {}).filter(([other]) => other !== key))
}

describe('"This wall" on a side with no finish of its own', () => {
  it('shows the color of its room until a pick gives the side a copy', async () => {
    const roomColor = solidTreatment(ROOM.color, 'matte')
    const before = painted(twoRoomProject(), [wallsOfRoomAt(LEFT_POINT), roomColor])
    const { paint, user } = await renderUnderA(before)

    await user.click(scopeOption(THIS_WALL))

    expect(coveringOption('Plain color')).toBeChecked()
    expect(pressedChips(ROOM.name)).not.toEqual([])
    expect(statusLine(FOLLOWS_ITS_ROOM)).not.toBeNull()
    expect(sameAsTheRoom()).not.toBeInTheDocument()

    await user.click(chips(OTHER.name)[0]!)

    expect(paint()).toEqual({
      ...before.paint,
      [surfaceKey(LEFT_SIDE)]: solidTreatment(OTHER.color, 'matte'),
    })
    expect(screen.queryByText(FOLLOWS_ITS_ROOM)).not.toBeInTheDocument()
    expect(pressedScope()).toEqual([THIS_WALL])
    expect(sameAsTheRoom()).toBeInTheDocument()
  })

  it('shows the paper of its room as chosen', async () => {
    const { user } = await renderUnderA(paperedRoom(twoRoomProject()))

    await user.click(scopeOption(THIS_WALL))

    expect(coveringOption('Striped wallpaper')).toBeChecked()
    expect(screen.getByRole('group', { name: 'Pattern color' })).toBeInTheDocument()
    expect(statusLine(FOLLOWS_ITS_ROOM)).not.toBeNull()
  })

  it('has no line and no button on a face with no finish anywhere', async () => {
    const { user } = await renderUnderA(twoRoomProject())

    for (const name of [ALL_WALLS, THIS_WALL]) {
      await user.click(scopeOption(name))

      const lines = [FOLLOWS_ITS_ROOM, KEEPS_ITS_OWN, ROOMS_DIFFER, RUNS_ALONG_TWO_ROOMS]
      expect(lines.filter((line) => screen.queryByText(line) !== null)).toEqual([])
      expect(sameAsTheRoom()).not.toBeInTheDocument()
    }
  })
})

const WEATHER_SIDE = surfaceKey(whole('south', 'right'))
const STORY = surfaceKey({ kind: 'story-exterior', floorId: 'ground' })

describe('"Same as the room" on the weather side of a wall with a bay', () => {
  async function followTheRoom(paint: Project['paint']) {
    const user = userEvent.setup()
    const house = houseProject(houseFloor([southBay()]))
    const rendered = inspect('south', { ...house, paint: structuredClone(paint ?? {}) })
    await user.click(option('B'))
    await user.click(sameAsTheRoomButton())
    return rendered
  }

  it('keeps the outdoor look of the side under its outdoor face, in one step', async () => {
    const { session, paint } = await followTheRoom({ [WEATHER_SIDE]: SIDE_FINISH })

    expect(paint()).toEqual({
      [surfaceKey(exteriorRegionRef('south', 'right'))]: SIDE_FINISH,
    })

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual({ [WEATHER_SIDE]: SIDE_FINISH })
    expect(session.canUndo()).toBe(false)
  })

  it('only removes the entry of the side where the story has a cladding', async () => {
    const cladding = { [STORY]: claddingOf('clapboard') }

    const { paint } = await followTheRoom({ ...cladding, [WEATHER_SIDE]: SIDE_FINISH })

    expect(paint()).toEqual(cladding)
  })
})
