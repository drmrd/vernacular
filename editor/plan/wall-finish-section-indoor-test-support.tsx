import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { EditorSessionProvider } from '../../bridge'
import { createPerceivedColorStore } from '../../bridge/perceived-color/perceived-color-store'
import { PerceivedColorContext } from '../../bridge/react/perceived-color-context'
import { SurfaceSelectionContext } from '../../bridge/react/surface-selection-context'
import { createSurfaceSelectionStore } from '../../bridge/selection/surface-selection-store'
import { ownSurfacePaint, type Project, type ProjectCommand, type SurfaceRef } from '../../core'
import { PARTITION_WALL_ID, twoRoomProject } from '../../core/commands/testing/room-finish-fixtures'
import { createEditorSession } from '../../session/testing'
import { FollowsOwner } from './follows-owner-test-support'
import { indoorWallOf } from './indoor-wall-test-support'
import { SAMPLE } from './wall-finish-section-outside-fixtures-test-support'
import { WallFinishSection } from './wall-finish-section'

interface Setup {
  project?: Project
  wallId?: string
  active?: SurfaceRef
  sampledOn?: SurfaceRef
  /** The wall is handed no stretch toward a room. */
  withoutIndoor?: boolean
}

/** The section of a wall of the two room house, over a live session. */
export function renderIndoorSection(setup: Setup = {}) {
  const { project = twoRoomProject(), wallId = PARTITION_WALL_ID, active, sampledOn } = setup
  const session = createEditorSession(project)
  const surfaces = createSurfaceSelectionStore()
  if (active !== undefined) surfaces.select(active)
  const perceived = createPerceivedColorStore()
  if (sampledOn !== undefined) perceived.resolveSample({ surface: sampledOn, color: SAMPLE })
  const dispatch = vi.fn<(command: ProjectCommand) => void>((command) => {
    session.dispatch(command)
  })
  const section = (current: Project) => (
    <WallFinishSection
      wallId={wallId}
      treatmentFor={(ref) => ownSurfacePaint(current, ref)}
      recent={[]}
      dispatch={dispatch}
      indoor={setup.withoutIndoor === true ? undefined : indoorWallOf(current, wallId)}
    />
  )
  render(
    <EditorSessionProvider session={session}>
      <SurfaceSelectionContext.Provider value={surfaces}>
        <PerceivedColorContext.Provider value={perceived}>
          <FollowsOwner
            owner={{ subscribe: session.subscribe, current: session.getProject }}
            field={section}
          />
        </PerceivedColorContext.Provider>
      </SurfaceSelectionContext.Provider>
    </EditorSessionProvider>,
  )
  return { session, surfaces, paint: () => session.getProject().paint }
}
