import { vi } from 'vitest'
import { createEnvironmentSessionStore } from '../../bridge'
import { DEFAULT_ENVIRONMENT_STATE, type ViewStyle } from '../../core'
import type { ViewMode } from '../viewport/view-mode'
import { createViewStyleCommand } from './view-style-commands'

/** An environment session store at the given style and the view style command over a view in the given mode. */
export function styleCommandOver(mode: ViewMode, style: ViewStyle = 'daylight') {
  const environment = createEnvironmentSessionStore({ ...DEFAULT_ENVIRONMENT_STATE, style })
  const command = createViewStyleCommand({ mode, setMode: vi.fn() }, environment)
  return { environment, command }
}
