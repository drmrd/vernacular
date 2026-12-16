import { detectRenderBackend } from '../../engine'
import { SceneChromeProvider } from './scene-chrome'
import { SceneFailureHost } from './scene-failure-host'
import { LiveSceneView, type SceneFrameloop } from './live-scene-view'

/** The 3D viewport. Renders the live scene whenever the runtime can drive a backend, on
 *  WebGPU or on the renderer's own WebGL 2 fallback, and an accessible message when it
 *  can drive neither. */
export function SceneCanvas({
  backdrop,
  frameloop,
}: {
  backdrop?: string
  frameloop?: SceneFrameloop
}) {
  if (detectRenderBackend() === 'unsupported') return <SceneFailureHost kind="start" />
  return (
    <SceneChromeProvider>
      <LiveSceneView backdrop={backdrop} frameloop={frameloop} />
    </SceneChromeProvider>
  )
}
