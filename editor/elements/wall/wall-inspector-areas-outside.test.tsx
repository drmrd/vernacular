import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { builtinCladdingPatterns, getEntry, type WallFaceId } from '../../../core'
import { regionKey } from '../../../core/commands/testing/finish-region-fixture'
import { LEFT_POINT, twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { THIS_WALL } from '../../plan/indoor-wall-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { scopeNames } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import {
  areaRow,
  areaRowIfAny,
  chooseRadio,
  onlyRegion,
} from '../room/room-inspector-areas-test-support'
import {
  AN_AREA,
  addShape,
  chooseAnArea,
  facesOfBand,
  newestRegion,
  offeredShapes,
  renderWalls,
  seedArea,
} from './wall-inspector-areas-test-support'

installFakeClock()

const SOUTH_WALL = `${GROUND_FLOOR_ID}-south`
const OUTDOORS: WallFaceId = { wallId: SOUTH_WALL, side: 'right' }
const CLICKED = { kind: 'wall-face' as const, ...OUTDOORS }
const OUTSIDE_SHAPES = [
  'Base',
  'Upper band',
  'Band below the top',
  'Turn the corner',
  'Diagonal',
  'Custom shape',
]
const BRICK = getEntry(builtinCladdingPatterns, 'brick-flemish-bond')!.name

function clickedOutdoors() {
  const rendered = renderWalls(twoRoomProject())
  rendered.selectWall(SOUTH_WALL, CLICKED)
  return rendered
}

async function addedOutdoors(shape: string) {
  const rendered = clickedOutdoors()
  await chooseAnArea()
  await addShape(shape)
  return rendered
}

const reference = (label: 'From' | 'To') =>
  screen.getByRole('combobox', { name: new RegExp(`^${label}\\b`) })

describe('"Applies to" for a wall clicked on an outdoor face', () => {
  it('offers this story, this wall, and an area', () => {
    clickedOutdoors()

    expect(scopeNames()).toEqual(['This story', THIS_WALL, AN_AREA])
  })

  it('lists under "An area" the areas of the outside of the story', async () => {
    const { session } = clickedOutdoors()
    seedArea(session, 'Sill band', 'outside')
    seedArea(session, 'Left dado', LEFT_POINT)

    await chooseAnArea()

    expect(areaRow('Sill band')).toBeInTheDocument()
    expect(areaRowIfAny('Left dado')).not.toBeInTheDocument()
  })

  it('offers the shapes of an area of the outside', async () => {
    clickedOutdoors()
    await chooseAnArea()

    expect(await offeredShapes(OUTSIDE_SHAPES)).toEqual(OUTSIDE_SHAPES)
  })
})

describe('an area added from the outside of a wall', () => {
  it('belongs to the outside of the story', async () => {
    const { session } = await addedOutdoors('Base')

    const scope = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID }
    expect(onlyRegion(session.getProject()).scope).toEqual(scope)
  })

  it('turns the corners from the clicked face', async () => {
    const { session } = await addedOutdoors('Turn the corner')

    expect(facesOfBand(newestRegion(session))).toEqual([
      `${GROUND_FLOOR_ID}-east right`,
      `${GROUND_FLOOR_ID}-south right`,
      `${GROUND_FLOOR_ID}-west right`,
    ])
  })

  it('measures its heights above the floor level or below the top of the wall', async () => {
    await addedOutdoors('Base')

    for (const label of ['From', 'To'] as const) {
      expect(reference(label)).toHaveDisplayValue('above the floor level')
      const offered = within(reference(label)).getAllByRole('option')
      expect(offered.map((option) => option.textContent)).toEqual(
        expect.arrayContaining(['above the floor level', 'below the top of the wall']),
      )
    }
  })

  it('takes a cladding, with the mortar and the size of its brick', async () => {
    const { session } = await addedOutdoors('Base')

    await chooseRadio('Cladding', BRICK)

    const { id } = onlyRegion(session.getProject())
    expect(session.getProject().paint?.[regionKey(id)]).toBeDefined()
    expect(screen.getByRole('group', { name: 'Mortar' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Brick size' })).toBeInTheDocument()
  })
})
