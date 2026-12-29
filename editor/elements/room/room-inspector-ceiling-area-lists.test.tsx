import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import {
  addFinishRegion,
  finishRegionRef,
  type FaceRun,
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

const SOUTH_SPANS = [{ wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' as const }]
const SOUTH_RUN = alongSpans(...SOUTH_SPANS)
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

const storedNames = (project: Project) => project.finishRegions!.map(({ name }) => name)

/** The areas as the list shows them, the topmost first, read from their remove buttons. */
function listed(): string[] {
  return screen
    .getAllByRole('button', { name: /^Remove / })
    .map((one) => (one.getAttribute('aria-label') ?? one.textContent ?? '').slice('Remove '.length))
}

/** Strips of ceiling on chosen walls, of which the attic wall is not a wall of the room. */
const ATTIC = { wallId: 'attic', side: 'left' as const }
const stripAlong = (run: FaceRun): FinishRegionPart => ({ kind: 'ceiling-band', run, depthMm: 300 })
const HALF_LOST = stripAlong({ kind: 'faces', spans: [...SOUTH_SPANS, ATTIC] })
const LOST = stripAlong({ kind: 'faces', spans: [ATTIC] })

function addArea(session: EditorSession, name: string, part: FinishRegionPart): void {
  const target = { kind: 'room' as const, room: roomNodeAt(session.getProject(), LEFT_POINT) }
  act(() => {
    session.dispatch(addFinishRegion({ id: name.toLowerCase(), name, parts: [part], target }))
  })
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

describe('a move of an area in the list of the walls', () => {
  // The room stores Dado, Cornice, and Wrap in this order, and Cornice is on the ceiling only.
  it.each([
    { move: 'Move Dado up', stored: ['Cornice', 'Wrap', 'Dado'] },
    { move: 'Move Wrap down', stored: ['Wrap', 'Dado', 'Cornice'] },
  ])(
    'goes past the next area that the list shows with one press of $move, in one undo step',
    async ({ move, stored }) => {
      const { session, current } = renderWithAreas()
      await click(button('Walls'))
      await click(button('An area'))
      expect(listed()).toEqual(['Wrap', 'Dado'])

      await click(button(move))

      expect(listed()).toEqual(['Dado', 'Wrap'])
      expect(storedNames(current())).toEqual(stored)
      act(() => {
        session.undo()
      })
      expect(storedNames(current())).toEqual(['Dado', 'Cornice', 'Wrap'])
    },
  )
})

describe('the row of a strip of ceiling on chosen walls', () => {
  it('reads "not drawn" only when none of its walls is a wall of the room', async () => {
    const { session } = renderWithRoomSelected(twoRoomProject())
    addArea(session, 'Soffit', HALF_LOST)
    addArea(session, 'Cove', LOST)

    await click(button('Ceiling'))
    await click(button('An area'))

    expect(areaRow('Soffit')).not.toHaveTextContent('not drawn')
    expect(areaRow('Cove')).toHaveTextContent(/Cove.*not drawn/)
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
