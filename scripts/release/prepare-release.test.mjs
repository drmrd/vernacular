import { describe, expect, it } from 'vitest'
import { prepareRelease } from './prepare-release.mjs'
import { changelogText, entryLine, releaseFiles } from './release-test-support.mjs'

const REPOSITORY = 'drmrd/vernacular'
const HEADING =
  '## [0.6.0](https://github.com/drmrd/vernacular/compare/v0.5.0...v0.6.0) (2027-01-15)'
const SUMMARY_PATH = 'docs/release-notes/0.6.0.md'

function group(title, ...entries) {
  return { title, entries }
}

function groupBlock({ title, entries }) {
  return `### ${title}\n\n${entries.map(entryLine).join('\n')}`
}

const features = group('Features', 'add a bay window')
const groups = [
  features,
  group('Refactoring', 'share the wall joins'),
  group('Tests', 'cover the bay window'),
]

function changelogWith(versionGroups) {
  return changelogText([
    { version: '0.7.0', previous: '0.6.0', groups: [group('Features', 'add a dormer')] },
    { version: '0.6.0', previous: '0.5.0', groups: versionGroups },
    { version: '0.5.0', previous: '0.4.0', groups: [group('Features', 'add a porch')] },
  ])
}

function prepare(parts = {}, repository = REPOSITORY) {
  const changelog = changelogWith(groups)
  const readFile = releaseFiles({ version: '0.6.0', changelog, ...parts })
  return prepareRelease({ readFile, repository })
}

function fullListUrl(repository) {
  return `https://github.com/${repository}/releases/download/v0.6.0/vernacular-0.6.0-changes.md`
}

function notesWithoutSummary(repository = REPOSITORY) {
  const sentence = `These are the features, bug fixes, and performance changes. The [full list of changes](${fullListUrl(repository)}) is attached to this release.`
  return `${[HEADING, sentence, groupBlock(features)].join('\n\n')}\n`
}

describe('prepareRelease', () => {
  it('gives the version of package.json, its tag, and the notes of its changelog section', () => {
    expect(prepare()).toMatchObject({
      version: '0.6.0',
      tag: 'v0.6.0',
      notes: notesWithoutSummary(),
      omitted: 0,
    })
  })

  it.each([REPOSITORY, 'a-fork-owner/vernacular'])(
    'links the notes to the full list among the files of the release in %s',
    (repository) => {
      const release = prepare({}, repository)

      expect(release.notes).toBe(notesWithoutSummary(repository))
      expect(release.fullList.name).toBe('vernacular-0.6.0-changes.md')
    },
  )

  it('puts the whole changelog section under its own title in the full list', () => {
    const section = [HEADING, ...groups.map(groupBlock)].join('\n\n\n')

    expect(prepare({ summary: 'Bay windows arrive.' }).fullList.text).toBe(
      `# Vernacular 0.6.0: full list of changes\n\n${section}\n`,
    )
  })

  it('counts the entries that the notes leave out, which the full list keeps', () => {
    const texts = Array.from({ length: 1500 }, (_, index) => `feature ${index + 1}`)
    const lastEntry = entryLine(texts.at(-1))

    const release = prepare({ changelog: changelogWith([group('Features', ...texts)]) })

    expect(release.omitted).toBeGreaterThan(0)
    expect(release.notes).toContain(`* ${release.omitted} more are in the [full list of changes](`)
    expect(release.notes).not.toContain(lastEntry)
    expect(release.fullList.text).toContain(lastEntry)
  })

  it('starts the notes with the summary that was written for the version', () => {
    expect(prepare({ summary: 'Bay windows arrive.\n' })).toMatchObject({
      notes: `Bay windows arrive.\n\n${notesWithoutSummary()}`,
      hasSummary: true,
      summaryPath: SUMMARY_PATH,
    })
  })

  it.each([
    ['there is no summary file', undefined],
    ['the summary file holds only spaces and newlines', '  \n\n  \n'],
  ])('reports no summary, and where to write one, when %s', (_, summary) => {
    expect(prepare({ summary })).toMatchObject({
      notes: notesWithoutSummary(),
      hasSummary: false,
      summaryPath: SUMMARY_PATH,
    })
  })

  it.each([
    ['package.json', { version: undefined }],
    ['CHANGELOG.md', { changelog: undefined }],
  ])('refuses a commit without %s', (path, absent) => {
    expect(() => prepare(absent)).toThrow(`${path} is missing`)
  })
})
