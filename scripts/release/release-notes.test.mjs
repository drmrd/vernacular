import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { changelogSection } from './changelog-section.mjs'
import { composeReleaseNotes, PUBLISHED_GROUP_TITLES } from './release-notes.mjs'
import { BREAKING_CHANGES_TITLE, changelogText, entryLine } from './release-test-support.mjs'

const FULL_LIST_URL =
  'https://github.com/drmrd/vernacular/releases/download/v0.6.0/vernacular-0.6.0-changes.md'
const HEADING =
  '## [0.6.0](https://github.com/drmrd/vernacular/compare/v0.5.0...v0.6.0) (2027-01-15)'
const SENTENCE = `These are the features, bug fixes, and performance changes. The [full list of changes](${FULL_LIST_URL}) is attached to this release.`

function sectionWith(...groups) {
  const changelog = changelogText([{ version: '0.6.0', previous: '0.5.0', groups }])
  return changelogSection(changelog, '0.6.0')
}

function group(title, ...entries) {
  return { title, entries }
}

function groupBlocks(title, ...texts) {
  return [`### ${title}`, texts.map(entryLine).join('\n')]
}

function notesText(...blocks) {
  return `${blocks.join('\n\n')}\n`
}

function compose(section, summary) {
  return composeReleaseNotes({ section, summary, fullListUrl: FULL_LIST_URL })
}

describe('composeReleaseNotes', () => {
  it('puts the summary, the heading, the full list link, and the main changes in that order', () => {
    const section = sectionWith(
      group('Features', 'add a bay window', 'add a porch'),
      group('Bug fixes', 'keep the gutter on its roof edge'),
      group('Refactoring', 'share the wall joins'),
      group('Tests', 'cover the bay window'),
    )
    const summary = '\nBay windows arrive.\n\nPorches do too.\n\n'

    expect(compose(section, summary)).toEqual({
      text: notesText(
        'Bay windows arrive.\n\nPorches do too.',
        HEADING,
        SENTENCE,
        ...groupBlocks('Features', 'add a bay window', 'add a porch'),
        ...groupBlocks('Bug fixes', 'keep the gutter on its roof edge'),
      ),
      omitted: 0,
    })
  })

  it.each([
    ['no summary', undefined],
    ['an empty summary', ''],
    ['a summary of only spaces and newlines', '  \n\n  \n'],
  ])('starts at the version heading with %s', (_, summary) => {
    const section = sectionWith(group('Features', 'add a bay window'))

    expect(compose(section, summary).text).toBe(
      notesText(HEADING, SENTENCE, ...groupBlocks('Features', 'add a bay window')),
    )
  })

  it('leaves the changes a user would not notice to the full list', () => {
    const section = sectionWith(
      group('Features', 'add a bay window'),
      group('Refactoring', 'share the wall joins'),
      group('Documentation', 'describe the roof edges'),
      group('Tests', 'cover the bay window'),
      group('Build', 'pin the bundler'),
      group('CI', 'cache the browsers'),
      group('Chores', 'tidy the ignore list'),
    )

    expect(compose(section).text).toBe(
      notesText(HEADING, SENTENCE, ...groupBlocks('Features', 'add a bay window')),
    )
  })

  it('shows breaking changes first and performance changes too', () => {
    const section = sectionWith(
      group(BREAKING_CHANGES_TITLE, 'the plan file has a new version'),
      group('Features', 'add a bay window'),
      group('Bug fixes', 'keep the gutter on its roof edge'),
      group('Performance', 'draw large plans faster'),
    )

    expect(compose(section).text).toBe(
      notesText(
        HEADING,
        SENTENCE,
        `### ${BREAKING_CHANGES_TITLE}`,
        '* the plan file has a new version',
        ...groupBlocks('Features', 'add a bay window'),
        ...groupBlocks('Bug fixes', 'keep the gutter on its roof edge'),
        ...groupBlocks('Performance', 'draw large plans faster'),
      ),
    )
  })

  it('gives only the heading and the sentence for a release without main changes', () => {
    const section = sectionWith(group('Refactoring', 'share the wall joins'))

    expect(compose(section)).toEqual({ text: notesText(HEADING, SENTENCE), omitted: 0 })
  })

  it('publishes the changelog sections of features, fixes, and performance changes', () => {
    const configPath = resolve(import.meta.dirname, '../../release-please-config.json')
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    const titles = config['changelog-sections']
      .filter(({ type }) => ['feat', 'fix', 'perf'].includes(type))
      .map(({ section }) => section)

    expect(titles).toHaveLength(3)
    expect(PUBLISHED_GROUP_TITLES).toEqual(expect.arrayContaining(titles))
  })
})
