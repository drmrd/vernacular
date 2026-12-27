import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname } from 'node:path'
import { describe, expect, it } from 'vitest'
import { releaseGithub } from './release-github.mjs'

const REPOSITORY = 'a-fork-owner/their-planner'
const MERGE_COMMIT = 'a'.repeat(40)
const EARLIER_COMMIT = 'b'.repeat(40)
const OWNER_AND_NAME = ['-f', 'owner=a-fork-owner', '-f', 'name=their-planner']

const WAITING_FIELDS =
  'pullRequests(states:MERGED,baseRefName:"main",labels:[$label],first:50,' +
  'orderBy:{field:CREATED_AT,direction:ASC}){nodes{number title mergeCommit{oid}}}'
const PULL_REQUEST_FIELDS = 'pullRequest(number:$number){number title mergeCommit{oid}}'
const RELEASE_FIELDS = 'release(tagName:$tag){isDraft} object(expression:$ref){oid}'

const newRelease = {
  tag: 'v0.6.0',
  commit: MERGE_COMMIT,
  notes: '## 0.6.0\n\nWindows like a fenêtre à guillotine.\n',
  fullList: { name: 'vernacular-0.6.0-changes.md', text: '* add a fenêtre à guillotine\n' },
}

/** A `gh` that keeps the arguments of each call and answers each with what `answer` gives. */
function fakeGh(answer = () => '') {
  const calls = []
  const runGh = (args) => {
    calls.push([...args])
    return answer(args)
  }
  return { calls, github: releaseGithub({ runGh, repository: REPOSITORY }) }
}

const answering = (repository) => fakeGh(() => JSON.stringify({ data: { repository } }))

const node = (number, oid) => ({
  number,
  title: `chore(main): release ${number}`,
  mergeCommit: oid && { oid },
})

/** The arguments of a query call; `variables` follow the owner and the name. */
function queryCall(fields, variables) {
  const query = expect.stringContaining(fields)
  return ['api', 'graphql', '-f', query, ...OWNER_AND_NAME, ...variables]
}

describe('reading pull requests through gh', () => {
  it('asks for the merged release pull requests that wait, the oldest first', () => {
    const nodes = [node(1850, EARLIER_COMMIT), node(1900, MERGE_COMMIT)]
    const { calls, github } = answering({ pullRequests: { nodes } })

    const waiting = github.findWaitingPullRequests()

    expect(waiting).toEqual([
      { number: 1850, title: 'chore(main): release 1850', mergeCommit: EARLIER_COMMIT },
      { number: 1900, title: 'chore(main): release 1900', mergeCommit: MERGE_COMMIT },
    ])
    expect(calls).toEqual([queryCall(WAITING_FIELDS, ['-f', 'label=autorelease: pending'])])
    expect(calls[0][3]).toMatch(/^query=/)
  })

  it('asks for one pull request by its number', () => {
    const { calls, github } = answering({ pullRequest: node(1682, MERGE_COMMIT) })

    const pullRequest = github.findPullRequest(1682)

    expect(pullRequest).toEqual({
      number: 1682,
      title: 'chore(main): release 1682',
      mergeCommit: MERGE_COMMIT,
    })
    expect(calls).toEqual([queryCall(PULL_REQUEST_FIELDS, ['-F', 'number=1682'])])
    expect(calls[0][3]).toMatch(/^query=/)
  })

  it('rejects a pull request that is not merged', () => {
    const { github } = answering({ pullRequest: node(12, null) })

    expect(() => github.findPullRequest(12)).toThrow(new Error('Pull request #12 is not merged'))
  })

  it('passes on the error of gh for a number that no pull request has', () => {
    const error = new Error('Could not resolve to a PullRequest with the number of 12.')
    const { github } = fakeGh(() => {
      throw error
    })

    expect(() => github.findPullRequest(12)).toThrow(error)
  })
})

describe('reading the state of a release through gh', () => {
  it('asks for the release of the tag and for the commit the tag is on', () => {
    const { calls, github } = answering({
      release: { isDraft: false },
      object: { oid: MERGE_COMMIT },
    })

    const state = github.findRelease('v0.5.0')

    expect(state).toEqual({ published: true, tagCommit: MERGE_COMMIT })
    const variables = ['-f', 'tag=v0.5.0', '-f', 'ref=refs/tags/v0.5.0^{commit}']
    expect(calls).toEqual([queryCall(RELEASE_FIELDS, variables)])
    expect(calls[0][3]).toMatch(/^query=/)
  })

  it.each([
    {
      state: 'a draft release as not published',
      answer: { release: { isDraft: true }, object: null },
      expected: { published: false, tagCommit: undefined },
    },
    {
      state: 'neither a release nor a tag',
      answer: { release: null, object: null },
      expected: { published: false, tagCommit: undefined },
    },
    {
      state: 'a tag without a release',
      answer: { release: null, object: { oid: EARLIER_COMMIT } },
      expected: { published: false, tagCommit: EARLIER_COMMIT },
    },
  ])('reports $state', ({ answer, expected }) => {
    const { github } = answering(answer)

    expect(github.findRelease('v0.5.0')).toStrictEqual(expected)
  })
})

/** A `gh` that reads the files of a publish command while it runs, and then fails if told to. */
function fakePublishingGh(error) {
  const seen = {}
  const { calls, github } = fakeGh((args) => {
    const notesPath = args[args.indexOf('--notes-file') + 1]
    seen.folder = dirname(notesPath)
    seen.notes = readFileSync(notesPath, 'utf8')
    seen.fullList = readFileSync(`${seen.folder}/${newRelease.fullList.name}`, 'utf8')
    if (error) throw error
    return ''
  })
  return { calls, github, seen }
}

describe('publishing a release through gh', () => {
  it('creates it at the commit, with the notes and the full list as files', () => {
    const { calls, github, seen } = fakePublishingGh()

    github.publishRelease(newRelease)

    const asset = `${seen.folder}/vernacular-0.6.0-changes.md#Full list of changes`
    expect(calls).toEqual([
      [
        ...['release', 'create', 'v0.6.0', asset, '--repo', REPOSITORY, '--title', 'v0.6.0'],
        ...['--notes-file', `${seen.folder}/notes.md`, '--target', MERGE_COMMIT],
      ],
    ])
    expect(seen.notes).toBe(newRelease.notes)
    expect(seen.fullList).toBe(newRelease.fullList.text)
    expect(dirname(seen.folder)).toBe(tmpdir())
    expect(existsSync(seen.folder)).toBe(false)
  })

  it('removes the files also when gh fails, and passes its error on', () => {
    const error = new Error('HTTP 422')
    const { github, seen } = fakePublishingGh(error)

    expect(() => github.publishRelease(newRelease)).toThrow(error)
    expect(seen.fullList).toBe(newRelease.fullList.text)
    expect(existsSync(seen.folder)).toBe(false)
  })
})

describe('marking a pull request as released through gh', () => {
  const labels = `repos/${REPOSITORY}/issues/1900/labels`
  const addTagged = ['api', '--method', 'POST', labels, '-f', 'labels[]=autorelease: tagged']
  const removePending = ['api', '--method', 'DELETE', `${labels}/autorelease%3A%20pending`]

  it('adds the tagged label before it removes the pending one', () => {
    const { calls, github } = fakeGh()

    github.markReleased(1900)

    expect(calls).toEqual([addTagged, removePending])
  })

  it('keeps the pending label when the tagged one cannot be added', () => {
    const error = new Error('HTTP 403')
    const { calls, github } = fakeGh(() => {
      throw error
    })

    expect(() => github.markReleased(1900)).toThrow(error)
    expect(calls).toEqual([addTagged])
  })
})
