import { describe, expect, it } from 'vitest'
import { changelogSection } from './changelog-section.mjs'
import { BREAKING_CHANGES_TITLE, changelogText, entryLine } from './release-test-support.mjs'

const COMPARE_URL = 'https://github.com/drmrd/vernacular/compare'

function features(...texts) {
  return { title: 'Features', entries: texts }
}

function expectedFeatures(heading, ...texts) {
  const entries = texts.map(entryLine)
  return {
    heading,
    text: `${heading}\n\n\n### Features\n\n${entries.join('\n')}`,
    groups: [{ title: 'Features', entries }],
  }
}

const threeVersions = changelogText([
  { version: '0.6.0', previous: '0.5.0', groups: [features('add a bay window')] },
  { version: '0.5.0', previous: '0.4.0', groups: [features('add a porch', 'add a gutter')] },
  { version: '0.4.0', previous: '0.3.0', groups: [features('add a chimney')] },
])

describe('changelogSection', () => {
  it.each([
    ['first', '0.6.0', '0.5.0', ['add a bay window']],
    ['middle', '0.5.0', '0.4.0', ['add a porch', 'add a gutter']],
    ['last', '0.4.0', '0.3.0', ['add a chimney']],
  ])(
    'gives the %s of three versions its own heading and entries only',
    (_, version, previous, texts) => {
      const heading = `## [${version}](${COMPARE_URL}/v${previous}...v${version}) (2027-01-15)`

      expect(changelogSection(threeVersions, version)).toEqual(expectedFeatures(heading, ...texts))
    },
  )

  it('gives the groups in the order of the changelog, under their titles', () => {
    const changelog = changelogText([
      {
        version: '0.6.0',
        previous: '0.5.0',
        groups: [
          { title: BREAKING_CHANGES_TITLE, entries: ['the plan file has a new version'] },
          features('add a bay window'),
          { title: 'Tests', entries: ['cover the bay window'] },
        ],
      },
    ])

    expect(changelogSection(changelog, '0.6.0').groups).toEqual([
      { title: '⚠ BREAKING CHANGES', entries: ['* the plan file has a new version'] },
      { title: 'Features', entries: [entryLine('add a bay window')] },
      { title: 'Tests', entries: [entryLine('cover the bay window')] },
    ])
  })

  describe('with a first release whose heading has no link', () => {
    const changelog = changelogText([
      { version: '0.2.0', previous: '0.1.0', groups: [features('add a plan editor')] },
      { version: '0.1.0', date: '2026-06-02', groups: [features('start the project')] },
    ])

    it('finds that release', () => {
      expect(changelogSection(changelog, '0.1.0')).toEqual(
        expectedFeatures('## 0.1.0 (2026-06-02)', 'start the project'),
      )
    })

    it('ends the version above it at its heading', () => {
      const heading = `## [0.2.0](${COMPARE_URL}/v0.1.0...v0.2.0) (2027-01-15)`

      expect(changelogSection(changelog, '0.2.0')).toEqual(
        expectedFeatures(heading, 'add a plan editor'),
      )
    })
  })

  it.each(['0.5.01', '10.5.0', '0x5x0'])('does not take version %s for 0.5.0', (lookalike) => {
    const changelog = changelogText([
      { version: lookalike, previous: '0.5.0', groups: [features('add a porch')] },
    ])

    expect(() => changelogSection(changelog, '0.5.0')).toThrow(
      'CHANGELOG.md has no section for version 0.5.0',
    )
  })

  it('keeps a breaking change that runs over several lines as one entry', () => {
    const breakingChange = [
      'the plan file stores walls by their faces.',
      'Open an older file once to convert it.',
      '',
      '  * Attached rooms move with the faces.',
    ].join('\n')
    const changelog = changelogText([
      {
        version: '0.6.0',
        previous: '0.5.0',
        groups: [
          { title: BREAKING_CHANGES_TITLE, entries: [breakingChange] },
          features('add a bay window'),
        ],
      },
    ])

    expect(changelogSection(changelog, '0.6.0').groups).toEqual([
      { title: '⚠ BREAKING CHANGES', entries: [`* ${breakingChange}`] },
      { title: 'Features', entries: [entryLine('add a bay window')] },
    ])
  })

  it('keeps an entry that quotes heading marks as one entry', () => {
    const quotingMarks = 'split at "### " and "## [0.5.0]" marks'
    const changelog = changelogText([
      { version: '0.6.0', previous: '0.5.0', groups: [features(quotingMarks)] },
    ])

    expect(changelogSection(changelog, '0.6.0').groups).toEqual([
      { title: 'Features', entries: [entryLine(quotingMarks)] },
    ])
  })

  it('leaves a last Unreleased section out of the version above it', () => {
    const released = changelogText([
      { version: '0.1.0', date: '2026-06-02', groups: [features('start the project')] },
    ])
    const changelog = `${released}\n## [Unreleased]\n\n### Added\n\n- a documentation surface\n`

    expect(changelogSection(changelog, '0.1.0')).toEqual(
      expectedFeatures('## 0.1.0 (2026-06-02)', 'start the project'),
    )
  })

  it('refuses a version that the changelog has no section for', () => {
    expect(() => changelogSection(threeVersions, '9.9.9')).toThrow(
      'CHANGELOG.md has no section for version 9.9.9',
    )
  })
})
