import type { EnvironmentSessionStore } from '../../bridge'
import type { ViewControls } from '../viewport/view-mode'
import type { EditorCommand } from './command'

/** The command that switches the 3D view between the daylight and drafting styles. */
export function createViewStyleCommand(
  view: ViewControls,
  environment: EnvironmentSessionStore,
): EditorCommand {
  return {
    id: 'toggle-view-style',
    label: 'Switch between Daylight and Drafting',
    keybindings: ['T'],
    isEnabled: () => view.mode !== 'plan',
    run: () => {
      const state = environment.getEnvironment()
      environment.setEnvironment({
        ...state,
        style: state.style === 'daylight' ? 'drafting' : 'daylight',
      })
    },
  }
}
