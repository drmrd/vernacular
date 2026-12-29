import { describe, it, expect } from 'vitest'
import { screen, within } from '@testing-library/react'
import {
  builtinInteriorWallCoverings,
  getEntry,
  roomSurfaceKey,
  surfaceKey,
  treatmentForPattern,
  type PatternFinish,
  type Project,
} from '../../../core'
import { twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { DISTINCT_COLORS } from '../../paint/cladding-values-fixtures-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { ALL_ROOMS, STORY_WALLS } from '../../plan/room-finish-section-fixtures-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { textField, typeAndPause } from '../live-inspector-test-support'
import { renderWithRoomSelected } from './room-inspector-walls-test-support'

installFakeClock()

const NEW_SECOND = DISTINCT_COLORS[2]!
const STORY_KEY = surfaceKey(STORY_WALLS)
const NEW_SIZE_MM = 200

const COVERINGS = [
  { id: 'striped-wallpaper', legend: 'Pattern color', size: 'Repeat' },
  { id: 'subway-tile', legend: 'Grout', size: 'Tile height' },
]

function coveringOf(patternId: string): PatternFinish {
  const entry = getEntry(builtinInteriorWallCoverings, patternId)!
  return treatmentForPattern(entry) as PatternFinish
}

/** The two room house with the covering on the walls of its story, which the left room shows. */
function storyCovered(patternId: string): Project {
  return { ...twoRoomProject(), paint: { [STORY_KEY]: coveringOf(patternId) } }
}

async function renderOnWalls(patternId: string, scope: string) {
  const rendered = renderWithRoomSelected(storyCovered(patternId))
  await typingUser().click(button('Walls'))
  await typingUser().click(button(scope))
  return rendered
}

/** The paint of the house once the walls of the scope hold the changed covering. */
function paintWith(project: Project, scope: string, changed: PatternFinish) {
  if (scope === ALL_ROOMS) return { [STORY_KEY]: changed }
  const recordId = project.roomRecords?.[0]?.id ?? ''
  return {
    [STORY_KEY]: coveringOf(changed.patternId),
    [roomSurfaceKey('room-walls', recordId)]: changed,
  }
}

async function chooseSecondColor(legend: string) {
  const colors = within(screen.getByRole('group', { name: legend }))
  await typingUser().click(colors.getByRole('button', { name: NEW_SECOND.name }))
}

describe.each(COVERINGS)('the walls of a room in $id', ({ id, legend, size }) => {
  describe.each(['This room', ALL_ROOMS])('for "%s"', (scope) => {
    it(`take another color under "${legend}" and nothing else`, async () => {
      const { current } = await renderOnWalls(id, scope)

      await chooseSecondColor(legend)

      const before = coveringOf(id)
      const changed = { ...before, colors: [before.colors[0]!, NEW_SECOND.color] }
      expect(current().paint).toStrictEqual(paintWith(current(), scope, changed))
    })

    it(`take another "${size}" and nothing else`, async () => {
      const { current } = await renderOnWalls(id, scope)

      await typeAndPause(textField(size), String(NEW_SIZE_MM))

      const changed = { ...coveringOf(id), scale: NEW_SIZE_MM }
      expect(current().paint).toStrictEqual(paintWith(current(), scope, changed))
    })
  })

  it.each(['Floor', 'Ceiling'])('show no color or size of it on the %s', async (surface) => {
    await renderOnWalls(id, 'This room')
    expect(screen.getByRole('group', { name: legend })).toBeInTheDocument()

    await typingUser().click(button(surface))

    expect(screen.queryByRole('group', { name: legend })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: size })).not.toBeInTheDocument()
  })
})
