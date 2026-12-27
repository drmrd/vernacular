import { describe, expect, it, vi } from 'vitest'
import { runPublishRelease } from './publish-release.mjs'
import { changelogText, fakeGit, fakeGithub, releaseFiles } from './release-test-support.mjs'

const REPOSITORY = 'a-fork-owner/vernacular'
const MERGE_COMMIT = 'a'.repeat(40)
const EARLIER_COMMIT = 'b'.repeat(40)
const OTHER_COMMIT = 'c'.repeat(40)

const pullRequest = {
  number: 1900,
  title: 'chore(main): release 0.6.0',
  mergeCommit: MERGE_COMMIT,
}
const earlierVersionPullRequest = {
  number: 1850,
  title: 'chore(main): release 0.5.1',
  mergeCommit: EARLIER_COMMIT,
}

function filesOf(version) {
  const groups = [{ title: 'Features', entries: ['add a bay window'] }]
  const changelog = changelogText([{ version, previous: '0.5.0', groups }])
  return releaseFiles({ version, changelog })
}

/** The state GitHub gives for each tag; a tag that is not named has no release and no commit. */
function releaseStates(states) {
  return (tag) => states[tag] ?? { published: false, tagCommit: undefined }
}

function publish(github) {
  const git = fakeGit({ [MERGE_COMMIT]: filesOf('0.6.0'), [EARLIER_COMMIT]: filesOf('0.5.1') })
  const lines = []
  const writeNotes = vi.fn()
  const log = (line) => lines.push(line)
  const run = () => runPublishRelease([], { github, git, repository: REPOSITORY, writeNotes, log })
  return { run, lines, writeNotes }
}

const methodsAndSubjects = (calls) =>
  calls.map(([method, subject]) => [method, subject.tag ?? subject])

describe('repeating a publish run that stopped', () => {
  it('only marks the pull request when its release is already published, and says so', () => {
    const findRelease = releaseStates({ 'v0.6.0': { published: true, tagCommit: MERGE_COMMIT } })
    const github = fakeGithub({ waiting: [pullRequest], findRelease })
    const { run, lines } = publish(github)

    run()

    expect(github.calls).toEqual([['markReleased', 1900]])
    expect(lines).toEqual(['v0.6.0 is already published'])
  })

  it('goes on to the next pull request after one whose release is already published', () => {
    const findRelease = releaseStates({ 'v0.6.0': { published: true, tagCommit: MERGE_COMMIT } })
    const github = fakeGithub({ waiting: [pullRequest, earlierVersionPullRequest], findRelease })

    publish(github).run()

    expect(methodsAndSubjects(github.calls)).toEqual([
      ['markReleased', 1900],
      ['publishRelease', 'v0.5.1'],
      ['markReleased', 1850],
    ])
  })

  it('publishes at a tag that is on the merge commit and has no release yet', () => {
    const findRelease = releaseStates({ 'v0.6.0': { published: false, tagCommit: MERGE_COMMIT } })
    const github = fakeGithub({ waiting: [pullRequest], findRelease })
    const { run, lines } = publish(github)

    run()

    expect(methodsAndSubjects(github.calls)).toEqual([
      ['publishRelease', 'v0.6.0'],
      ['markReleased', 1900],
    ])
    expect(lines).toEqual(['Published v0.6.0 from pull request #1900'])
  })
})

describe('publishing when the state of the tag forbids it', () => {
  it.each([
    { state: 'has no release', published: false },
    { state: 'has a published release', published: true },
  ])('stops, and writes nothing, when a tag on another commit $state', ({ published }) => {
    const findRelease = releaseStates({ 'v0.6.0': { published, tagCommit: OTHER_COMMIT } })
    const github = fakeGithub({ waiting: [pullRequest, earlierVersionPullRequest], findRelease })
    const { run, lines, writeNotes } = publish(github)

    expect(run).toThrow(
      new Error(
        `The tag v0.6.0 is on commit ${OTHER_COMMIT}, not on ${MERGE_COMMIT}, ` +
          'the merge commit of pull request #1900',
      ),
    )
    expect(github.calls).toEqual([])
    expect(writeNotes).not.toHaveBeenCalled()
    expect(lines).toEqual([])
  })

  it('passes on the error of a release lookup that fails, and writes nothing', () => {
    const lookupError = new Error('GitHub did not answer')
    const findRelease = () => {
      throw lookupError
    }
    const github = fakeGithub({ waiting: [pullRequest], findRelease })
    const { run, lines, writeNotes } = publish(github)

    expect(run).toThrow(lookupError)
    expect(github.calls).toEqual([])
    expect(writeNotes).not.toHaveBeenCalled()
    expect(lines).toEqual([])
  })
})
