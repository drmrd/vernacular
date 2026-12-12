import { useEffect, useRef, useState } from 'react'

import { BUILTIN_ELEMENT_BUILDERS, createSceneView, type SceneView } from '../../engine'

/**
 * One scene view for the component's lifetime. A cleanup that no setup follows before the
 * microtask is an unmount, not a StrictMode remount, so the view is disposed then and
 * `onDisposed` runs; a StrictMode remount runs the effect again at once and so cancels the
 * disposal. Activity hiding counts as an unmount here. Pass a stable `onDisposed`, since a new
 * one runs the effect again.
 */
export function useOwnedSceneView(onDisposed?: () => void): SceneView {
  const [view] = useState(() => createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS }))
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      queueMicrotask(() => {
        if (mounted.current) return
        view.dispose()
        onDisposed?.()
      })
    }
  }, [view, onDisposed])
  return view
}
