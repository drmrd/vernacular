import { useLayoutEffect, useState } from 'react'
import { useScenePlacementStore } from '../../bridge'
import { useResolvedTheme } from '../design-system'
import { DEFAULT_GHOST_COLOR, resolveGhostColor } from '../plan/ghost-color'
import { useArmedToolSession } from '../tools/armed-tool-session'
import { useToolFeedback } from '../tools/tool-feedback-context'

// The ghost color, read from the theme wrapper, where data-theme puts the tokens: at mount, and
// again when the theme changes, since the shell that holds the link never remounts.
function useGhostColor(): string {
  const theme = useResolvedTheme()
  const [color, setColor] = useState(DEFAULT_GHOST_COLOR)
  useLayoutEffect(() => {
    const themed = document.querySelector('[data-theme]') ?? document.documentElement
    const themedStyle = getComputedStyle(themed)
    setColor(resolveGhostColor((name) => themedStyle.getPropertyValue(name)))
  }, [theme])
  return color
}

/**
 * A render-nothing layer that hands the 3D pane the scene handlers of the armed tool and the prisms
 * of the ghost it shows, and takes them back when the tool has none or ends.
 */
export function ScenePlacementLink(): null {
  const store = useScenePlacementStore()
  const scene = useArmedToolSession()?.scene
  const ghost = useToolFeedback().feedback.ghost
  const color = useGhostColor()
  useLayoutEffect(() => {
    if (store === null || scene === undefined) return
    store.set({
      ...scene,
      ghost: ghost ? { prisms: ghost.prisms, color, snapped: ghost.snapped } : null,
    })
    return () => store.set(null)
  }, [store, scene, ghost, color])
  return null
}
