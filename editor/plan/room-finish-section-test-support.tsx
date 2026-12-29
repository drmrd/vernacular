// Test-only support for the room finish section suites. Nothing outside a test imports this,
// so the @testing-library/react dependency never reaches the shipped bundle.
import type { ReactElement } from 'react'
import { render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../bridge'
import { PerceivedColorContext } from '../../bridge/react/perceived-color-context'
import { createPerceivedColorStore } from '../../bridge/perceived-color/perceived-color-store'
import {
  DEFAULT_METRIC_PREFERENCES,
  ownSurfacePaint,
  resolveSurfacePaint,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { newHouseProject, withInstalledTextures, GRASS } from '../paint/texture-picker-test-support'
import { RoomFinishSection } from './room-finish-section'
import {
  RECORDED_ROOM,
  SAMPLE_COLOR,
  type SectionRoom,
} from './room-finish-section-fixtures-test-support'

export interface SectionOptions {
  room?: SectionRoom
  paint?: Record<string, SurfaceTreatment>
  /** The surface that is active when the section mounts. */
  active?: SurfaceRef
  /** The surface the perceived-color sample names, when there is a sample. */
  sampled?: SurfaceRef
  /** The sides with a finish of their own, toward the room and toward any room of its story. */
  ownFaces?: Partial<Record<'room' | 'story', SurfaceRef[]>>
}

function perceivedStoreFor(surface: SurfaceRef | undefined) {
  const store = createPerceivedColorStore()
  if (surface !== undefined) store.resolveSample({ surface, color: SAMPLE_COLOR })
  return store
}

/** Renders the section over a project that holds `paint`, with the grass texture installed. */
export function renderSection({
  room = RECORDED_ROOM,
  paint,
  active,
  sampled,
  ownFaces = {},
}: SectionOptions = {}) {
  const project = newHouseProject()
  if (paint !== undefined) project.paint = paint
  const store = createSurfaceSelectionStore()
  if (active !== undefined) store.select(active)
  const dispatch = vi.fn<(command: ProjectCommand) => void>()
  const resetWallFaces = vi.fn<(faces: readonly SurfaceRef[]) => void>()
  const section: ReactElement = (
    <PerceivedColorContext.Provider value={perceivedStoreFor(sampled)}>
      <SurfaceSelectionProvider store={store}>
        <RoomFinishSection
          room={room}
          treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
          ownTreatmentFor={(ref) => ownSurfacePaint(project, ref)}
          recent={[]}
          dispatch={dispatch}
          preferences={DEFAULT_METRIC_PREFERENCES}
          ownWallFaces={(scope) => ownFaces[scope] ?? []}
          resetWallFaces={resetWallFaces}
        />
      </SurfaceSelectionProvider>
    </PerceivedColorContext.Provider>
  )
  // The size field of a paper or a tile needs a session.
  const session = createEditorSession(project)
  render(
    <EditorSessionProvider session={session}>
      {withInstalledTextures([GRASS], section)}
    </EditorSessionProvider>,
  )
  return { store, dispatch, resetWallFaces }
}

/** The wall props of a section over rooms whose wall faces all follow. */
export function noWallFaces() {
  return {
    preferences: DEFAULT_METRIC_PREFERENCES,
    ownWallFaces: () => [],
    resetWallFaces: vi.fn(),
  }
}

export function button(name: string): HTMLElement {
  return screen.getByRole('button', { name })
}

/** The label of the pressed button of one of the section's two switches. */
export function chosenIn(group: 'Applies to' | 'Surface'): string | null {
  const switchGroup = screen.getByRole('group', { name: group })
  return within(switchGroup).getByRole('button', { pressed: true }).textContent
}

/** The lines of text of the section; its status line counts only while it has a text. */
export function hintLines(): (string | null)[] {
  const lines = document.querySelectorAll('.finish-section__hint:not(:empty)')
  return Array.from(lines, (line) => line.textContent)
}
