import type { SettingKey } from '../../session'

/** The 3D view's render quality: a pinned level, or automatic to follow the render backend. */
export type QualitySetting = 'automatic' | 'full' | 'plain'

/** The stored render quality. Anything but one of its three names counts as not stored. */
export const QUALITY_SETTING: SettingKey<QualitySetting> = {
  name: 'renderQuality',
  defaultValue: 'automatic',
  parse: (raw) => (raw === 'automatic' || raw === 'full' || raw === 'plain' ? raw : undefined),
}
