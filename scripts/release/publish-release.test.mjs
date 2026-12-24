import { describe, expect, it, vi } from 'vitest'
import { prepareRelease } from './prepare-release.mjs'
import { runPublishRelease } from './publish-release.mjs'
import {
  changelogText,
  entryLine,
  fakeGit,
  fakeGithub,
  releaseFiles,
} from './release-test-support.mjs'

const REPOSITORY = 'a-fork-owner/vernacular'
const MERGE_COMMIT = 'a'.repeat(40)
const LATER_COMMIT = 'b'.repeat(40)

const pullRequest = {
  number: 1900,
  title: 'chore(main): release 0.6.0',
  mergeCommit: MERGE_COMMIT,
}
const earlierVersionPullRequest = {
  number: 1850,
  title: 'chore(main): release 0.5.1',
  mergeCommit: LATER_COMMIT,
}

function filesOf(version, entry) {
  const groups = [{ title: 'Features', entries: [entry] }]
  const changelog = changelogText([{ version, previous: '0.5.0', groups }])
  return releaseFiles({ version, changelog, summary: `Notes of ${version}.` })
}

const mergedFiles = filesOf('0.6.0', 'add a bay window')

function newRelease(files, commit) {
  const { tag, notes, fullList } = prepareRelease({ readFile: files, repository: REPOSITORY })
  return { tag, commit, notes, fullList }
}

function publish({ github, git = fakeGit({ [MERGE_COMMIT]: mergedFiles }) }) {
  const lines = []
  const writeNotes = vi.fn()
  const log = (line) => lines.push(line)
  const run = () => runPublishRelease([], { github, git, repository: REPOSITORY, writeNotes, log })
  return { run, lines, writeNotes }
}

describe('publishing the release of a merged release pull request', () => {
  it('publishes what the files at the merge commit give, marks the pull request, and says so', () => {
    const github = fakeGithub({ waiting: [pullRequest] })
    const { run, lines } = publish({ github })

    run()

    expect(github.calls).toEqual([
      ['publishRelease', newRelease(mergedFiles, MERGE_COMMIT)],
      ['markReleased', 1900],
    ])
    expect(lines).toContain('Published v0.6.0 from pull request #1900')
  })

  it('marks the pull request as released only after the release is published', () => {
    const github = fakeGithub({ waiting: [pullRequest] })

    publish({ github }).run()

    expect(github.calls.map(([method]) => method)).toEqual(['publishRelease', 'markReleased'])
  })

  it('reads the release files at the merge commit, not at a later one', () => {
    const github = fakeGithub({ waiting: [pullRequest] })
    const git = fakeGit({
      [LATER_COMMIT]: filesOf('0.6.0', 'add a dormer'),
      [MERGE_COMMIT]: mergedFiles,
    })

    publish({ github, git }).run()

    const [[, release]] = github.calls
    expect(release.notes).toContain(entryLine('add a bay window'))
    expect(release.fullList.text).not.toContain('add a dormer')
  })

  it('writes nothing, and says why, when no merged release pull request is waiting', () => {
    const github = fakeGithub()
    const { run, lines, writeNotes } = publish({ github })

    run()

    expect(github.calls).toEqual([])
    expect(writeNotes).not.toHaveBeenCalled()
    expect(lines).toContain('No merged release pull request is waiting')
  })
})

describe('publishing when several release pull requests are waiting', () => {
  const earlierVersionFiles = filesOf('0.5.1', 'add a porch')
  const git = fakeGit({ [MERGE_COMMIT]: mergedFiles, [LATER_COMMIT]: earlierVersionFiles })
  const waiting = [pullRequest, earlierVersionPullRequest]

  it('publishes each of them, in the order they are found', () => {
    const github = fakeGithub({ waiting })
    const { run, lines } = publish({ github, git })

    run()

    expect(github.calls).toEqual([
      ['publishRelease', newRelease(mergedFiles, MERGE_COMMIT)],
      ['markReleased', 1900],
      ['publishRelease', newRelease(earlierVersionFiles, LATER_COMMIT)],
      ['markReleased', 1850],
    ])
    expect(lines).toEqual(
      expect.arrayContaining([
        'Published v0.6.0 from pull request #1900',
        'Published v0.5.1 from pull request #1850',
      ]),
    )
  })

  it('stops at a release that cannot be published, and leaves its label and the rest', () => {
    const publishError = new Error('body is too long')
    const github = fakeGithub({ waiting, publishError })
    const { run } = publish({ github, git })

    expect(run).toThrow(publishError)
    expect(github.calls).toEqual([['publishRelease', newRelease(mergedFiles, MERGE_COMMIT)]])
  })
})
