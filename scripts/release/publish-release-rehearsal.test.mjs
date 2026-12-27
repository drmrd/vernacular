import { describe, expect, it, vi } from 'vitest'
import { prepareRelease } from './prepare-release.mjs'
import { runPublishRelease } from './publish-release.mjs'
import { changelogText, fakeGit, fakeGithub, releaseFiles } from './release-test-support.mjs'

const REPOSITORY = 'a-fork-owner/vernacular'
const MERGE_COMMIT = 'a'.repeat(40)
const WAITING_COMMIT = 'b'.repeat(40)
const OTHER_COMMIT = 'c'.repeat(40)
// Enough entries that the notes have to be cut, so the number left out is not zero.
const ENTRY_COUNT = 1200

const pullRequest = {
  number: 1682,
  title: 'chore(main): release 0.5.0',
  mergeCommit: MERGE_COMMIT,
}
const waitingPullRequest = {
  number: 1900,
  title: 'chore(main): release 0.6.0',
  mergeCommit: WAITING_COMMIT,
}

/** Entries with accented letters, so a count of characters is not a count of bytes. */
function filesOf(version) {
  const entries = Array.from(
    { length: ENTRY_COUNT },
    (_, index) => `add fenêtre à guillotine ${index}`,
  )
  const groups = [{ title: 'Features', entries }]
  const changelog = changelogText([{ version, previous: '0.4.0', groups }])
  return releaseFiles({ version, changelog })
}

const mergedFiles = filesOf('0.5.0')
const git = fakeGit({ [MERGE_COMMIT]: mergedFiles, [WAITING_COMMIT]: filesOf('0.6.0') })
const prepared = prepareRelease({ readFile: mergedFiles, repository: REPOSITORY })

/** The given state for the tag of the rehearsed release; no other tag exists. */
function stateOfTheTag(state) {
  return (tag) => (tag === 'v0.5.0' ? state : { published: false, tagCommit: undefined })
}

function publish(argv, github) {
  const lines = []
  const writeNotes = vi.fn()
  const log = (line) => lines.push(line)
  const deps = { github, git, repository: REPOSITORY, writeNotes, log }
  return { run: () => runPublishRelease(argv, deps), lines, writeNotes }
}

const rehearse = (github) => publish(['--rehearse', '1682'], github)

describe('rehearsing the release of a merged pull request', () => {
  it('shows the notes and says what would be published, whatever the label is', () => {
    const github = fakeGithub({ waiting: [waitingPullRequest], released: [pullRequest] })
    const { run, lines, writeNotes } = rehearse(github)

    run()

    const noteBytes = Buffer.byteLength(prepared.notes, 'utf8')
    const fileBytes = Buffer.byteLength(prepared.fullList.text, 'utf8')
    expect(prepared.omitted).toBeGreaterThan(0)
    expect(writeNotes.mock.calls).toEqual([[prepared.notes]])
    expect(lines).toEqual([
      'Rehearsal: nothing is published',
      `v0.5.0 at ${MERGE_COMMIT}, from pull request #1682`,
      `Notes: ${noteBytes} of 120000 bytes, ${prepared.omitted} entries left to the full list`,
      `Attached file: vernacular-0.5.0-changes.md, ${fileBytes} bytes`,
      'The release does not exist yet',
    ])
    expect(github.calls).toEqual([])
  })

  it.each([
    {
      state: { published: false, tagCommit: undefined },
      line: 'The release does not exist yet',
    },
    {
      state: { published: true, tagCommit: MERGE_COMMIT },
      line: 'The release is already published',
    },
    {
      state: { published: false, tagCommit: MERGE_COMMIT },
      line: 'The tag exists without a release',
    },
  ])('writes nothing, waiting pull requests included: $line', ({ state, line }) => {
    const waiting = [pullRequest, waitingPullRequest]
    const github = fakeGithub({ waiting, findRelease: stateOfTheTag(state) })
    const { run, lines } = rehearse(github)

    run()

    expect(lines.at(-1)).toBe(line)
    expect(github.calls).toEqual([])
  })
})

describe('a rehearsal that a real run could not follow', () => {
  it.each([
    { state: 'has no release', published: false },
    { state: 'has a published release', published: true },
  ])('stops when a tag on another commit $state', ({ published }) => {
    const findRelease = stateOfTheTag({ published, tagCommit: OTHER_COMMIT })
    const github = fakeGithub({ released: [pullRequest], findRelease })
    const { run, writeNotes } = rehearse(github)

    expect(run).toThrow(
      new Error(
        `The tag v0.5.0 is on commit ${OTHER_COMMIT}, not on ${MERGE_COMMIT}, ` +
          'the merge commit of pull request #1682',
      ),
    )
    expect(writeNotes).not.toHaveBeenCalled()
    expect(github.calls).toEqual([])
  })
})

describe('the arguments of a publish run', () => {
  const waiting = [pullRequest, waitingPullRequest]

  it.each([
    { argv: ['--rehearse'] },
    { argv: ['--rehearse', ''] },
    { argv: ['--rehearse', 'abc'] },
    { argv: ['--rehearse', '1682abc'] },
    { argv: ['--rehearse', 'abc1682'] },
    { argv: ['--rehearse', '0'] },
    { argv: ['--rehearse', '01682'] },
  ])('asks for a pull request number, and publishes nothing, for $argv', ({ argv }) => {
    const github = fakeGithub({ waiting })

    expect(publish(argv, github).run).toThrow(
      new Error('Give the number of a merged release pull request after --rehearse'),
    )
    expect(github.calls).toEqual([])
  })

  it.each([
    { argv: ['--rehearsal', '1682'], unknown: '--rehearsal' },
    { argv: ['1682'], unknown: '1682' },
    { argv: ['--rehearse', '1682', '--publish'], unknown: '--publish' },
  ])('rejects $unknown, and publishes nothing', ({ argv, unknown }) => {
    const github = fakeGithub({ waiting })

    expect(publish(argv, github).run).toThrow(new Error(`Unknown argument: ${unknown}`))
    expect(github.calls).toEqual([])
  })
})
