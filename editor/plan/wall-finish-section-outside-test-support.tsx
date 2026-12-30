import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { EditorSessionProvider } from '../../bridge'
import { PerceivedColorContext } from '../../bridge/react/perceived-color-context'
import { SurfaceSelectionContext } from '../../bridge/react/surface-selection-context'
import { createPerceivedColorStore } from '../../bridge/perceived-color/perceived-color-store'
import { createSurfaceSelectionStore } from '../../bridge/selection/surface-selection-store'
import { surfaceKey, type Project, type ProjectCommand, type SurfaceRef } from '../../core'
import { createEditorSession } from '../../session/testing'
import { newHouseProject } from '../paint/texture-picker-test-support'
import { FollowsOwner } from './follows-owner-test-support'
import type { OutdoorWall } from './outdoor-wall'
import { WALL_ID, SAMPLE } from './wall-finish-section-outside-fixtures-test-support'
import { WallFinishSection } from './wall-finish-section'

interface Setup {
  /** Absent for a wall with no outdoor face. */
  outdoor?: OutdoorWall
  active?: SurfaceRef | null
  paint?: Project['paint']
  sampledOn?: SurfaceRef
}

/** The section over a live session whose project holds `paint`. */
export function renderOutsideSection({ outdoor, active = null, paint = {}, sampledOn }: Setup) {
  const project = newHouseProject()
  project.paint = structuredClone(paint)
  const session = createEditorSession(project)
  const surfaces = createSurfaceSelectionStore()
  if (active !== null) surfaces.select(active)
  const perceived = createPerceivedColorStore()
  if (sampledOn !== undefined) perceived.resolveSample({ surface: sampledOn, color: SAMPLE })
  const dispatch = vi.fn<(command: ProjectCommand) => void>((command) => {
    session.dispatch(command)
  })
  const current = () => session.getProject().paint
  render(
    <EditorSessionProvider session={session}>
      <SurfaceSelectionContext.Provider value={surfaces}>
        <PerceivedColorContext.Provider value={perceived}>
          <FollowsOwner
            owner={{ subscribe: session.subscribe, current }}
            field={(stored) => (
              <WallFinishSection
                wallId={WALL_ID}
                treatmentFor={(ref) => stored?.[surfaceKey(ref)]}
                recent={[]}
                dispatch={dispatch}
                outdoor={outdoor}
              />
            )}
          />
        </PerceivedColorContext.Provider>
      </SurfaceSelectionContext.Provider>
    </EditorSessionProvider>,
  )
  const entry = (ref: SurfaceRef) => current()?.[surfaceKey(ref)]
  return { surfaces, dispatch, entry, session }
}
