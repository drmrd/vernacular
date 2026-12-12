import { StrictMode, type ReactNode } from 'react'

import {
  DEFAULT_ENVIRONMENT_STATE,
  FLOOR_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  moveWallEndpoint,
  type ViewStyle,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createActiveFloorStore } from '../active-floor/active-floor-store'
import {
  createEnvironmentSessionStore,
  createSceneSessionStore,
  EnvironmentSessionProvider,
  SceneSessionProvider,
  type SceneSessionStore,
} from '../index'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { ActiveFloorProvider } from './active-floor-provider'
import { EditorSessionProvider } from './editor-session-provider'
import { HEIGHT_MM, RIGHT_MM, partitionedWalls } from './partitioned-floor-test-support'

// A real editor session, scene session, and active floor under their real providers, so the
// framed-scene hook runs against the same wiring the live view has. The floor is a rectangle
// split by a partition, so it derives two rooms and an edit can rebuild them.

export const FLOOR_ID = 'g'
export const FLOOR_NODE_ID = `${FLOOR_NODE_PREFIX}${FLOOR_ID}`
const PARTITION_ID = 'g-partition'

export interface FramedSceneEnvironmentOptions {
  /** A project with no floors, so the shown graph is empty. */
  withoutFloors?: boolean
  /** The view style the environment session opens in. Daylight when omitted. */
  style?: ViewStyle
  /** A roof on the floor, so the scene holds one to show or hide. */
  withRoof?: boolean
}

export interface FramedSceneEnvironment {
  /** The editor session the providers share, for tests that read its history or project. */
  session: EditorSession
  /** The scene session the providers share, for setting the user's overlay choice. */
  sceneSession: SceneSessionStore
  /** Switches the environment session's view style. */
  setStyle(style: ViewStyle): void
  wrapper: (props: { children: ReactNode }) => ReactNode
  /** The same providers inside React.StrictMode. */
  strictWrapper: (props: { children: ReactNode }) => ReactNode
  /** The scene-graph ids of the rooms the project derives right now. */
  roomIds(): string[]
  /** Slides the partition wall to a new x, which rebuilds the rooms on both sides of it. */
  movePartitionTo(xMm: number): void
}

function framedSceneProject(withFloors: boolean, withRoof: boolean) {
  const project = createEmptyProject({
    name: 'Framed scene hook',
    units: 'metric',
    period: 'period',
    appVersion: '0',
  })
  if (withFloors) {
    const floor = createFloor('Ground', { id: FLOOR_ID, walls: partitionedWalls(RIGHT_MM, 'g-') })
    project.floors.push(withRoof ? { ...floor, roofs: [sampleRoof()] } : floor)
  }
  return project
}

export function framedSceneEnvironment(
  options: FramedSceneEnvironmentOptions = {},
): FramedSceneEnvironment {
  const project = framedSceneProject(options.withoutFloors !== true, options.withRoof === true)
  const session = createEditorSession(project)
  const sceneSession = createSceneSessionStore()
  const environmentSession = createEnvironmentSessionStore({
    ...DEFAULT_ENVIRONMENT_STATE,
    style: options.style ?? 'daylight',
  })
  const activeFloor = createActiveFloorStore(options.withoutFloors === true ? null : FLOOR_ID)
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <EditorSessionProvider session={session}>
        <EnvironmentSessionProvider store={environmentSession}>
          <SceneSessionProvider store={sceneSession}>
            <ActiveFloorProvider store={activeFloor}>{children}</ActiveFloorProvider>
          </SceneSessionProvider>
        </EnvironmentSessionProvider>
      </EditorSessionProvider>
    )
  }
  function strictWrapper({ children }: { children: ReactNode }) {
    return <StrictMode>{wrapper({ children })}</StrictMode>
  }
  return {
    session,
    sceneSession,
    setStyle(style) {
      environmentSession.setEnvironment({ ...environmentSession.getEnvironment(), style })
    },
    wrapper,
    strictWrapper,
    roomIds: () => session.getSceneGraph().rooms.map((room) => room.id),
    movePartitionTo(xMm) {
      session.dispatch(moveWallEndpoint(FLOOR_ID, PARTITION_ID, 'start', { x: xMm, y: 0 }))
      session.dispatch(moveWallEndpoint(FLOOR_ID, PARTITION_ID, 'end', { x: xMm, y: HEIGHT_MM }))
    },
  }
}

/** Whether any edge-overlay line sits under the root, read structurally so the test stays off three. */
export function containsEdgeLines(root: {
  traverse(callback: (object: { type: string }) => void): void
}): boolean {
  let found = false
  root.traverse((object) => {
    if (object.type === 'LineSegments') found = true
  })
  return found
}
