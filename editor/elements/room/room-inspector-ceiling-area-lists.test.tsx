import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import {
  addFinishRegion,
  finishRegionRef,
  type FinishRegion,
  type FinishRegionPart,
  type Project,
  type RoomSurfaceKind,
} from '../../../core'
import { wainscotParts } from '../../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { alongSpans, bandPart } from '../../../core/scene/finish-region-covers-test-support'
import type { EditorSession } from '../../../session'
import { installFakeClock } from '../../plan/live-field-test-support'
import { button, chosenIn } from '../../plan/room-finish-section-test-support'
import { areaRow, areaRowIfAny, click } from './room-inspector-areas-test-support'
import { renderWithRoomSelected } from './room-inspector-walls-test-support'

installFakeClock()

const SOUTH_RUN = alongSpans({ wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' })
const borderPart: FinishRegionPart = { kind: 'ceiling-band', run: { kind: 'all' }, depthMm: 450 }

/** A wrap has a part on the south wall and then one on the ceiling along it. */
const AREAS: [string, readonly FinishRegionPart[]][] = [
  ['Dado', wainscotParts()],
  ['Cornice', [borderPart]],
  ['Wrap', [bandPart({ run: SOUTH_RUN }), { kind: 'ceiling-band', run: SOUTH_RUN, depthMm: 600 }]],
]

function addAreas(session: EditorSession): void {
  for (const [name, parts] of AREAS) {
    const room = roomNodeAt(session.getProject(), LEFT_POINT)
    const target = { kind: 'room' as const, room }
    act(() => {
      session.dispatch(addFinishRegion({ id: name.toLowerCase(), name, parts, target }))
    })
  }
}

function regionNamed(project: Project, name: string): FinishRegion {
  return project.finishRegions!.find((region) => region.name === name)!
}

/** The inspector with the left room selected, which has an area of each kind. */
function renderWithAreas() {
  const rendered = renderWithRoomSelected(twoRoomProject())
  addAreas(rendered.session)
  return rendered
}

describe('the areas that "An area" lists for a surface of a room', () => {
  it.each([
    { surface: 'Walls', listed: ['Dado', 'Wrap'], absent: 'Cornice' },
    { surface: 'Ceiling', listed: ['Cornice', 'Wrap'], absent: 'Dado' },
  ])('are those with a part there, under $surface', async ({ surface, listed, absent }) => {
    renderWithAreas()

    await click(button(surface))
    await click(button('An area'))

    for (const name of listed) expect(areaRow(name)).toBeInTheDocument()
    expect(areaRowIfAny(absent)).not.toBeInTheDocument()
  })
})

describe('a switch of the surface with an area chosen', () => {
  it('keeps an area that wraps from the walls onto the ceiling', async () => {
    const { current, surfaceSelection } = renderWithAreas()
    await click(button('Walls'))
    await click(button('An area'))
    await click(areaRow('Wrap'))

    await click(button('Ceiling'))

    expect(chosenIn('Applies to')).toBe('An area')
    expect(areaRow('Wrap')).toHaveAttribute('aria-pressed', 'true')
    const wrap = regionNamed(current(), 'Wrap')
    expect(surfaceSelection.getActiveSurface()).toEqual(finishRegionRef(wrap))
  })

  it.each<{ surface: string; area: string; other: string; kind: RoomSurfaceKind }>([
    { surface: 'Walls', area: 'Dado', other: 'Ceiling', kind: 'room-ceiling' },
    { surface: 'Ceiling', area: 'Cornice', other: 'Walls', kind: 'room-walls' },
  ])(
    'leaves an area of the $surface only, $area, for the whole of the other surface',
    async ({ surface, area, other, kind }) => {
      const { current, surfaceSelection } = renderWithAreas()
      await click(button(surface))
      await click(button('An area'))
      await click(areaRow(area))

      await click(button(other))

      expect(chosenIn('Applies to')).toBe('This room')
      const whole = roomSurfaceAt(current(), LEFT_POINT, kind)
      expect(surfaceSelection.getActiveSurface()).toEqual(whole)
    },
  )
})

describe('a click in 3D on the ceiling of a selected room', () => {
  it.each(['Cornice', 'Wrap'])(
    'on a piece of the area "%s" opens the ceiling with that area and its ceiling part',
    (name) => {
      const { current, surfaceSelection } = renderWithAreas()

      act(() => surfaceSelection.select(finishRegionRef(regionNamed(current(), name))))

      expect(chosenIn('Surface')).toBe('Ceiling')
      expect(chosenIn('Applies to')).toBe('An area')
      expect(areaRow(name)).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('textbox', { name: /depth/i })).toBeInTheDocument()
    },
  )

  it('beside the areas targets the ceiling of the room', () => {
    const { current, surfaceSelection } = renderWithAreas()

    act(() => surfaceSelection.select(roomSurfaceAt(current(), LEFT_POINT, 'room-ceiling')))

    expect(chosenIn('Surface')).toBe('Ceiling')
    expect(chosenIn('Applies to')).toBe('This room')
  })
})
