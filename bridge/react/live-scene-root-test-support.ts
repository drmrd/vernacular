import { createRoot } from '@react-three/fiber'

import type { SceneGraph } from '../../core'
import type { FramedScene } from '../../engine'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { builtinView, updateAndFrame } from './scene-view-once-test-support'

// A root on the 3D library's own React root with a stand-in renderer: the frame loop never runs
// and the size is fixed, so no canvas context is needed.

const SIZE = { width: 800, height: 600, top: 0, left: 0 }

const EMPTY_GRAPH: SceneGraph = sceneGraph({
  nodes: [],
  walls: [],
  rooms: [],
  underlays: [],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [],
})

// The slice of a renderer the library touches while it configures a root and never draws.
const standInRenderer = {
  xr: {
    enabled: false,
    isPresenting: false,
    addEventListener() {},
    removeEventListener() {},
    setAnimationLoop() {},
  },
  shadowMap: { enabled: false, type: 0 },
  setPixelRatio() {},
  setSize() {},
  render() {},
}

export function emptyScene(): FramedScene {
  return updateAndFrame(builtinView(), { graph: EMPTY_GRAPH, paint: {} })
}

// The library's act() only batches work when React is told the test environment is acting.
export function setActEnvironment(acting: boolean): void {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = acting
}

export async function openLibraryRoot() {
  const root = createRoot(document.createElement('canvas'))
  await root.configure({ gl: standInRenderer as never, frameloop: 'never', size: SIZE })
  return root
}
