import type { RecoveryCopy, RecoveryCopyKind } from '../../session'
import { timeText } from './card-text'

const LABELS: Record<RecoveryCopyKind, string> = {
  ['rolling-snapshot']: 'Unsaved changes',
  ['session-start']: 'The project when a session started',
  ['recovered-copy']: 'Unsaved changes kept after a crash',
  ['earlier-recovered-copy']: 'Unsaved changes kept after an earlier crash',
  ['refused-snapshot']: 'Unsaved changes that did not open earlier',
  ['pre-migration']: 'The project before a format update',
  ['last-valid']: 'The last version that passed the check',
  ['pre-repair']: 'The project before a repair',
  ['unreadable-previous']: 'A stored file that could not be read',
  ['replaced-by-second-file']: 'The plan file that a second plan file replaced',
  ['set-aside-second-file']: 'A second plan file that was set aside',
  ['replaced-by-restore']: 'The project that a restored copy replaced',
  other: 'Another kept file',
}

export function recoveryCopyLabel(kind: RecoveryCopyKind): string {
  return LABELS[kind]
}

export function recoveryCopyLine(copy: RecoveryCopy): string {
  return `${recoveryCopyLabel(copy.kind)}, from ${timeText(copy.keptAt) ?? 'an unknown time'}`
}
