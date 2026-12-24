import { describe, expect, it } from 'vitest'
import { changelogSection } from './changelog-section.mjs'
import { composeReleaseNotes, NOTES_LIMIT_BYTES } from './release-notes.mjs'
import { BREAKING_CHANGES_TITLE, changelogText, entryLine } from './release-test-support.mjs'

const FULL_LIST_URL =
  'https://github.com/drmrd/vernacular/releases/download/v0.6.0/vernacular-0.6.0-changes.md'
const DOES_NOT_FIT =
  'The summary and the breaking changes do not fit in release notes of 120000 bytes'

// With its commit link, a text of this length makes a line of about 175 characters.
const ENTRY_TEXT_LENGTH = 75
// A breaking change has no commit link, so its text is nearly the whole line.
const BREAKING_TEXT_LENGTH = 173
// Longer than a "more" line, so that leaving one entry out always shortens the text.
const LONG_TEXT_LENGTH = 200

function numbered(kind, count, length = ENTRY_TEXT_LENGTH) {
  return Array.from({ length: count }, (_, index) => `${kind} ${index + 1} `.padEnd(length, 'x'))
}

function features(count, length) {
  return { title: 'Features', entries: numbered('feature', count, length) }
}

function bugFixes(count, length) {
  return { title: 'Bug fixes', entries: numbered('bug fix', count, length) }
}

function breakingChanges(count) {
  const entries = numbered('breaking change', count, BREAKING_TEXT_LENGTH)
  return { title: BREAKING_CHANGES_TITLE, entries }
}

function compose(groups, options = {}) {
  const changelog = changelogText([{ version: '0.6.0', previous: '0.5.0', groups }])
  const section = changelogSection(changelog, '0.6.0')
  return composeReleaseNotes({ section, fullListUrl: FULL_LIST_URL, ...options })
}

function moreLine(count) {
  const verb = count === 1 ? 'is' : 'are'
  return `* ${count} more ${verb} in the [full list of changes](${FULL_LIST_URL}).`
}

/** The entry lines a group shows, and the number its "more" line gives. */
function shownGroup(text, title) {
  const blocks = text.trimEnd().split('\n\n')
  const lines = blocks[blocks.indexOf(`### ${title}`) + 1].split('\n')
  const omitted = Number(/^\* (\d+) more /.exec(lines.at(-1))?.[1] ?? 0)
  const shortened = lines.at(-1) === moreLine(omitted)
  return { kept: shortened ? lines.slice(0, -1) : lines, omitted }
}

function bytes(text) {
  return Buffer.byteLength(text, 'utf8')
}

describe('composeReleaseNotes over the length limit', () => {
  const summary = 'Bay windows arrive. '.repeat(100).trim()
  // The bug fixes are longer, so cutting by size would not keep as many of them as of the features.
  const crowded = [features(1500, 60), bugFixes(900, 90)]

  it('drops the last entries of each list until the text fits, and counts them', () => {
    const notes = compose(crowded, { summary })
    const shown = crowded.map(({ title }) => shownGroup(notes.text, title))

    expect(bytes(notes.text)).toBeLessThanOrEqual(NOTES_LIMIT_BYTES)
    expect(bytes(notes.text)).toBeGreaterThanOrEqual(NOTES_LIMIT_BYTES - 500)
    expect(notes.text.startsWith(`${summary}\n\n## [0.6.0]`)).toBe(true)
    crowded.forEach(({ entries }, index) => {
      const { kept, omitted } = shown[index]
      expect(kept).toEqual(entries.slice(0, kept.length).map(entryLine))
      expect(kept.length + omitted).toBe(entries.length)
    })
    expect(notes.omitted).toBe(shown[0].omitted + shown[1].omitted)
  })

  it('cuts the longest list first, so two long lists end up equally long', () => {
    const notes = compose(crowded, { summary })
    const [featureCount, fixCount] = crowded.map(
      ({ title }) => shownGroup(notes.text, title).kept.length,
    )

    expect(featureCount).toBeLessThan(900)
    expect(Math.abs(featureCount - fixCount)).toBeLessThanOrEqual(1)
  })

  it('keeps a short list whole beside a very long one', () => {
    const fixes = bugFixes(5)

    const notes = compose([features(1500), fixes])

    expect(shownGroup(notes.text, 'Bug fixes')).toEqual({
      kept: fixes.entries.map(entryLine),
      omitted: 0,
    })
    expect(shownGroup(notes.text, 'Features').omitted).toBeGreaterThan(0)
  })

  it('cuts a text one byte over the limit and leaves a text at the limit alone', () => {
    const groups = [features(3, LONG_TEXT_LENGTH)]
    const whole = compose(groups)
    const limitBytes = bytes(whole.text)

    expect(compose(groups, { limitBytes })).toEqual(whole)

    const cut = compose(groups, { limitBytes: limitBytes - 1 })
    expect(cut.omitted).toBe(1)
    expect(bytes(cut.text)).toBeLessThan(limitBytes)
  })

  it('takes the later of two equally long lists and says that one more is in the full list', () => {
    const groups = [features(2, LONG_TEXT_LENGTH), bugFixes(2, LONG_TEXT_LENGTH)]
    const whole = compose(groups).text
    const lastFix = entryLine(groups[1].entries[1])

    expect(compose(groups, { limitBytes: bytes(whole) - 1 })).toEqual({
      text: whole.replace(lastFix, moreLine(1)),
      omitted: 1,
    })
  })

  it('counts the limit in bytes, not in characters', () => {
    const accented = Array.from({ length: 10 }, () => 'é'.repeat(LONG_TEXT_LENGTH))
    const groups = [{ title: 'Features', entries: accented }]
    // As many bytes as the whole text has characters, so only a count of bytes finds it too long.
    const limitBytes = compose(groups).text.length

    const notes = compose(groups, { limitBytes })

    expect(notes.omitted).toBeGreaterThan(0)
    expect(bytes(notes.text)).toBeLessThanOrEqual(limitBytes)
  })

  it('leaves out one more entry each time the limit is one byte too small, down to none', () => {
    const accented = Array.from({ length: 12 }, () => 'é'.repeat(LONG_TEXT_LENGTH))
    const groups = [{ title: 'Features', entries: accented }]
    let { text } = compose(groups)

    for (let expected = 1; expected <= accented.length; expected += 1) {
      const limitBytes = bytes(text) - 1
      const notes = compose(groups, { limitBytes })

      expect(notes.omitted).toBe(expected)
      expect(bytes(notes.text)).toBeLessThanOrEqual(limitBytes)
      text = notes.text
    }

    expect(text.endsWith(`### Features\n\n${moreLine(accented.length)}\n`)).toBe(true)
    const limitBytes = bytes(text) - 1
    expect(() => compose(groups, { limitBytes })).toThrow(
      `The summary and the breaking changes do not fit in release notes of ${limitBytes} bytes`,
    )
  })

  it('keeps cutting when the "more" line is longer than the entry it replaces', () => {
    const groups = [{ title: 'Features', entries: Array.from({ length: 5 }, () => 'a') }]
    const limitBytes = bytes(compose(groups).text) - 1

    const notes = compose(groups, { limitBytes })

    expect(notes.omitted).toBe(2)
    expect(bytes(notes.text)).toBeLessThanOrEqual(limitBytes)
  })

  it('never cuts breaking changes, even when fewer features than those are left', () => {
    const breaking = breakingChanges(500)

    const notes = compose([breaking, features(1500)])
    const shownFeatures = shownGroup(notes.text, 'Features')

    expect(shownGroup(notes.text, BREAKING_CHANGES_TITLE)).toEqual({
      kept: breaking.entries.map((entry) => `* ${entry}`),
      omitted: 0,
    })
    expect(shownFeatures.kept.length).toBeLessThan(500)
    expect(notes.omitted).toBe(shownFeatures.omitted)
    expect(bytes(notes.text)).toBeLessThanOrEqual(NOTES_LIMIT_BYTES)
  })

  it.each([
    ['a summary longer than the limit', [features(3)], 'a'.repeat(NOTES_LIMIT_BYTES)],
    ['more breaking changes than the limit holds', [breakingChanges(800)], undefined],
    [
      'a summary and breaking changes that fit alone but not together',
      [breakingChanges(500), features(100)],
      'a'.repeat(40_000),
    ],
  ])('refuses %s', (_, groups, longSummary) => {
    expect(() => compose(groups, { summary: longSummary })).toThrow(DOES_NOT_FIT)
  })
})
