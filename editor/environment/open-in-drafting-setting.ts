import type { SettingKey } from '../../session'

/** Whether a project's 3D view opens in drafting. Anything but a boolean counts as not stored. */
export const OPEN_IN_DRAFTING_SETTING: SettingKey<boolean> = {
  name: 'open-3d-view-in-drafting',
  defaultValue: false,
  parse: (raw) => (typeof raw === 'boolean' ? raw : undefined),
}
