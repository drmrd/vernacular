import { describe, expect, it } from 'vitest'
import type { RecoveryCopy, RecoveryCopyKind } from '../../session'
import { timeText } from './card-text'
import { recoveryCopyLabel, recoveryCopyLine } from './recovery-copy-text'

const EXPECTED_LABELS = [
  ['rolling-snapshot', 'Unsaved changes'],
  ['session-start', 'The project when a session started'],
  ['recovered-copy', 'Unsaved changes kept after a crash'],
  ['earlier-recovered-copy', 'Unsaved changes kept after an earlier crash'],
  ['refused-snapshot', 'Unsaved changes that did not open earlier'],
  ['pre-migration', 'The project before a format update'],
  ['last-valid', 'The last version that passed the check'],
  ['pre-repair', 'The project before a repair'],
  ['unreadable-previous', 'A stored file that could not be read'],
  ['replaced-by-second-file', 'The plan file that a second plan file replaced'],
  ['set-aside-second-file', 'A second plan file that was set aside'],
  ['other', 'Another kept file'],
] as const satisfies readonly (readonly [RecoveryCopyKind, string])[]

// Fails to compile when a kind has no expected label.
const everyKindHasALabel: [Exclude<RecoveryCopyKind, (typeof EXPECTED_LABELS)[number][0]>] extends [
  never,
]
  ? true
  : never = true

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
  it('has an expected label for every kind', () => {
    expect(everyKindHasALabel).toBe(true)
  })

  it.each(EXPECTED_LABELS)('names the %s kind in plain words', (kind, label) => {
    expect(recoveryCopyLabel(kind)).toBe(label)
  })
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
