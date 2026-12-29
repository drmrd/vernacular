import { render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { EditorSessionProvider, type EditorSession } from '../../bridge'
import {
  DEFAULT_METRIC_PREFERENCES,
  resolveSurfacePaint,
  surfaceKey,
  type Color,
  type Point,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import {
  LEFT_POINT,
  roomSurfaceAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { createEditorSession } from '../../session/testing'
import { FollowsOwner } from '../plan/follows-owner-test-support'
import { typingUser } from '../plan/live-field-test-support'
import { CladdingValues } from './cladding-values'
import { LEFT } from './cladding-values-fixtures-test-support'
import { newHouseProject } from './texture-picker-test-support'

interface Setup {
  paint: Record<string, SurfaceTreatment>
  surface?: SurfaceRef
  preferences?: UnitPreferences
  recent?: Color[]
}

/** The values of a cladding over a live session whose project holds `paint`. */
export function renderCladdingValues({
  paint,
  surface = LEFT,
  preferences = DEFAULT_METRIC_PREFERENCES,
  recent = [],
}: Setup) {
  const project = newHouseProject()
  project.paint = structuredClone(paint)
  const session: EditorSession = createEditorSession(project)
  const dispatch = vi.fn<(command: ProjectCommand) => void>((command) => {
    session.dispatch(command)
  })
  const entryOf = (surface: SurfaceRef) => () => session.getProject().paint?.[surfaceKey(surface)]
  const values = (shown: SurfaceRef) => (
    <EditorSessionProvider session={session}>
      <div data-testid="cladding-values">
        <FollowsOwner
          owner={{ subscribe: session.subscribe, current: entryOf(shown) }}
          field={(treatment) => (
            <CladdingValues
              surface={shown}
              treatment={treatment}
              recent={recent}
              preferences={preferences}
              dispatch={dispatch}
            />
          )}
        />
      </div>
      <button type="button">Elsewhere</button>
    </EditorSessionProvider>
  )
  const view = render(values(surface))
  const stored = entryOf(surface)
  const show = (next: SurfaceRef) => view.rerender(values(next))
  return { session, dispatch, stored, show }
}

/**
 * The values of the covering that the walls of a room show in the two room house, on the surface
 * that the room has now, as an inspector of the room gives it. The first write on a room names it,
 * which changes the ids in that surface.
 */
export function renderRoomWallValues(
  paint: Record<string, SurfaceTreatment>,
  point: Point = LEFT_POINT,
) {
  const project = twoRoomProject()
  project.paint = structuredClone(paint)
  const session: EditorSession = createEditorSession(project)
  const dispatch = (command: ProjectCommand) => {
    session.dispatch(command)
  }
  const paintText = () => JSON.stringify(session.getProject().paint)
  const valuesAt = (at: Point) => () => {
    const surface = roomSurfaceAt(session.getProject(), at, 'room-walls')
    return (
      <CladdingValues
        surface={surface}
        treatment={resolveSurfacePaint(session.getProject(), surface)}
        recent={[]}
        preferences={DEFAULT_METRIC_PREFERENCES}
        dispatch={dispatch}
      />
    )
  }
  const values = (at: Point) => (
    <EditorSessionProvider session={session}>
      <FollowsOwner
        owner={{ subscribe: session.subscribe, current: paintText }}
        field={valuesAt(at)}
      />
      <button type="button">Elsewhere</button>
    </EditorSessionProvider>
  )
  const view = render(values(point))
  const show = (at: Point) => view.rerender(values(at))
  return { session, show }
}

/** The unit that the length field with the label has pressed. */
export function pressedUnits(label: string) {
  const picker = screen.getByRole('group', { name: `${label} unit` })
  return within(picker)
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent)
}

/** Moves the focus off the field, to the button that the renderers here put beside the values. */
export async function leaveField(): Promise<void> {
  await typingUser().click(screen.getByRole('button', { name: 'Elsewhere' }))
}
