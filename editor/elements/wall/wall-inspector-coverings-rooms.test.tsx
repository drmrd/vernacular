import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import {
  roomSurfaceKey,
  surfaceKey,
  type PatternFinish,
  type Project,
  type SurfaceRef,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../../core/bay/bay-house-test-support'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { DISTINCT_COLORS } from '../../paint/cladding-values-fixtures-test-support'
import {
  ALL_WALLS,
  ROOMS_DIFFER,
  RUNS_ALONG_TWO_ROOMS,
  THIS_WALL,
  chosenCoverings,
  coveringOf,
  coveringOption,
  painted,
  roomWallsBeside,
  statusLine,
  wallsOfRoomAt,
} from '../../plan/indoor-wall-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import {
  option,
  pressedNames,
  pressedScope,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { textField, typeAndPause } from '../live-inspector-test-support'
import { LEFT_SIDE, inspectPartition } from './wall-inspector-coverings-test-support'
import { inspect } from './wall-inspector-live-test-support'

installFakeClock()
afterEach(cleanup)

/** The south wall of the two room house, whose inner side runs along both rooms. */
async function renderSouthUnderA() {
  const project = painted(
    twoRoomProject(),
    [wallsOfRoomAt(LEFT_POINT), coveringOf('striped-wallpaper')],
    [wallsOfRoomAt(RIGHT_POINT), coveringOf('beadboard')],
  )
  const rendered = inspect('g-south', project, GROUND_FLOOR_ID)
  await typingUser().click(option('A'))
  return rendered
}

describe('a wall side that runs along two rooms', () => {
  it('stands for the first room, and says how to choose the other', async () => {
    const { session, surfaces } = await renderSouthUnderA()

    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(coveringOption('Striped wallpaper')).toBeChecked()
    expect(statusLine(RUNS_ALONG_TWO_ROOMS)).not.toBeNull()

    act(() => surfaces.select(roomSurfaceAt(session.getProject(), RIGHT_POINT, 'room-walls')))

    expect(pressedNames()).toEqual(['A'])
    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(coveringOption('Beadboard')).toBeChecked()
  })

  it('shows nothing as chosen under "This wall" where the rooms differ', async () => {
    await renderSouthUnderA()

    await typingUser().click(scopeOption(THIS_WALL))

    expect(chosenCoverings()).toEqual([])
    expect(statusLine(ROOMS_DIFFER)).not.toBeNull()
  })
})

const [, , NEW_SECOND] = DISTINCT_COLORS as [unknown, unknown, (typeof DISTINCT_COLORS)[number]]
const STORY_KEY = surfaceKey({ kind: 'story-walls', floorId: GROUND_FLOOR_ID })
const NEW_SIZE_MM = 200

const COVERINGS = [
  { id: 'striped-wallpaper', legend: 'Pattern color', size: 'Repeat' },
  { id: 'subway-tile', legend: 'Grout', size: 'Tile height' },
]

/** The partition of a house whose story walls hold the covering, under A and the option. */
async function renderCovered(patternId: string, scope: string) {
  const project: Project = {
    ...twoRoomProject(),
    paint: { [STORY_KEY]: coveringOf(patternId) },
  }
  const rendered = inspectPartition(project)
  await typingUser().click(option('A'))
  await typingUser().click(scopeOption(scope))
  return rendered
}

/** The paint once the option holds the changed covering, and the story its own as before. */
function paintWith(project: Project, scope: string, changed: PatternFinish) {
  const recordId = roomNodeAt(project, LEFT_POINT).recordId ?? ''
  const key = scope === THIS_WALL ? surfaceKey(LEFT_SIDE) : roomSurfaceKey('room-walls', recordId)
  return { [STORY_KEY]: coveringOf(changed.patternId), [key]: changed }
}

describe.each(COVERINGS)('a wall that shows $id', ({ id, legend, size }) => {
  const before = coveringOf(id) as PatternFinish

  describe.each([ALL_WALLS, THIS_WALL])('under "%s"', (scope) => {
    it(`takes another color under "${legend}" and nothing else`, async () => {
      const { session, paint } = await renderCovered(id, scope)
      const colors = within(screen.getByRole('group', { name: legend }))

      await typingUser().click(colors.getByRole('button', { name: NEW_SECOND.name }))

      const changed = { ...before, colors: [before.colors[0]!, NEW_SECOND.color] }
      expect(paint()).toEqual(paintWith(session.getProject(), scope, changed))
    })

    it(`takes another "${size}" and nothing else`, async () => {
      const { session, paint } = await renderCovered(id, scope)

      await typeAndPause(textField(size), String(NEW_SIZE_MM))

      const changed = { ...before, scale: NEW_SIZE_MM }
      expect(paint()).toEqual(paintWith(session.getProject(), scope, changed))
    })
  })
})

const ISLAND = houseWall('island', { x: 2000, y: 3000 }, { x: 4000, y: 3000 })

describe('a wall that stands free in a room', () => {
  function inspectIsland() {
    const floor = houseFloor([], { walls: [...houseWalls(), ISLAND] })
    const rendered = inspect('island', houseProject(floor))
    const graph = rendered.session.getSceneGraph()
    const roomWalls: SurfaceRef = roomWallsBeside(
      graph,
      { wallId: 'island', side: 'left' },
      HOUSE_FLOOR_ID,
    )
    return { ...rendered, roomWalls }
  }

  it('presses A for the walls of its room when no letter was chosen', () => {
    const { surfaces, roomWalls } = inspectIsland()

    act(() => surfaces.select(roomWalls))

    expect(pressedNames()).toEqual(['A'])
    expect(pressedScope()).toEqual([ALL_WALLS])
  })

  it('presses the letter that was chosen last for the walls of its room', async () => {
    const { surfaces, roomWalls } = inspectIsland()

    for (const letter of ['B', 'A', 'B']) {
      await typingUser().click(option(letter))

      expect(surfaces.getActiveSurface()).toEqual(roomWalls)
      expect(pressedNames()).toEqual([letter])
      expect(pressedScope()).toEqual([ALL_WALLS])
    }
  })
})
