import { describe, expect, it } from 'vitest'
import type { RecoveryCopy, RecoveryCopyKind } from '../../session'
import { timeText } from './card-text'
import { recoveryCopyLabel, recoveryCopyLine } from './recovery-copy-text'

// A Record makes the compiler reject a kind that has no expected label.
/* eslint-disable @typescript-eslint/naming-convention -- the keys are the stored kind names, not renamable identifiers. */
const EXPECTED_LABELS: Record<RecoveryCopyKind, string> = {
  'rolling-snapshot': 'Unsaved changes',
  'session-start': 'The project when a session started',
  'recovered-copy': 'Unsaved changes kept after a crash',
  'earlier-recovered-copy': 'Unsaved changes kept after an earlier crash',
  'refused-snapshot': 'Unsaved changes that did not open earlier',
  'pre-migration': 'The project before a format update',
  'last-valid': 'The last version that passed the check',
  'pre-repair': 'The project before a repair',
  'unreadable-previous': 'A stored file that could not be read',
  'replaced-by-second-file': 'The plan file that a second plan file replaced',
  'set-aside-second-file': 'A second plan file that was set aside',
  'replaced-by-restore': 'The project that a restored copy replaced',
  other: 'Another kept file',
}
/* eslint-enable @typescript-eslint/naming-convention */

function copyOf(kind: RecoveryCopyKind, keptAt: string | undefined): RecoveryCopy {
  return {
    path: '.house-autosave/snapshot-1764000000000.json',
    kind,
    keptAt,
    digest: 'abc',
    verdict: { opens: true },
  }
}

describe('recoveryCopyLabel', () => {
  it.each(Object.keys(EXPECTED_LABELS) as RecoveryCopyKind[])(
    'names the %s kind in plain words',
    (kind) => {
      expect(recoveryCopyLabel(kind)).toBe(EXPECTED_LABELS[kind])
    },
  )
})

describe('recoveryCopyLine', () => {
  it('gives the label and the time the copy was kept', () => {
    const keptAt = '2026-11-30T09:15:00.000Z'
    expect(recoveryCopyLine(copyOf('rolling-snapshot', keptAt))).toBe(
      `Unsaved changes, from ${timeText(keptAt)}`,
    )
  })

  it('says the time is unknown when the copy has no time', () => {
    expect(recoveryCopyLine(copyOf('pre-repair', undefined))).toBe(
      'The project before a repair, from an unknown time',
    )
  })

  it('says the time is unknown when the time cannot be read', () => {
    expect(recoveryCopyLine(copyOf('other', 'not a time'))).toBe(
      'Another kept file, from an unknown time',
    )
  })
})
