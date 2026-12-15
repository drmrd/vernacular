import { useCallback, useState } from 'react'

import type { ViewStyle } from '../../core'

/** What the live view holds back until the lighting of the current render has reported. */
export interface LightingHold {
  /** True from mount until the first lighting report of the mount: the scene root stays out. */
  sceneHeld: boolean
  /** True while the lighting of this render has not reported: no frame counts as drawn. */
  framesHeld: boolean
  /** Reports the lighting of this render as ready; a call from a replaced lighting is ignored. */
  onLightingReady: () => void
}

// Daylight ignores the backdrop, as SceneLighting does when it builds a provider.
function lightingKey({ style, backdrop }: { style: ViewStyle; backdrop: string | undefined }) {
  return style === 'daylight' ? 'daylight' : `drafting ${backdrop ?? ''}`
}

/**
 * Holds the first frame of a mount, and the readiness signals of every later style switch, until
 * the lighting provider has reported ready, so no counted frame lacks the sky (issue 1314).
 */
export function useLightingHold(lighting: {
  style: ViewStyle
  backdrop: string | undefined
}): LightingHold {
  const key = lightingKey(lighting)
  // The hold compares lighting keys, so switching A to B and back to A before B reports releases
  // early; drafting's report within one microtask makes that unreachable.
  const [reported, setReported] = useState<string | null>(null)
  const onLightingReady = useCallback(() => setReported(key), [key])
  return { sceneHeld: reported === null, framesHeld: reported !== key, onLightingReady }
}
