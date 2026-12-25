import { prepareRelease } from './prepare-release.mjs'
import { NOTES_LIMIT_BYTES } from './release-notes.mjs'

const REHEARSE_FLAG = '--rehearse'
const PULL_REQUEST_NUMBER = /^[1-9]\d*$/

/**
 * @typedef {{ number: number, title: string, mergeCommit: string }} MergedPullRequest
 * @typedef {{ published: boolean, tagCommit: string | undefined }} ReleaseState
 * @typedef {{ tag: string, commit: string, notes: string, fullList: { name: string, text: string } }} NewRelease
 * @typedef {{
 *   findWaitingPullRequests: () => MergedPullRequest[],
 *   findPullRequest: (number: number) => MergedPullRequest,
 *   findRelease: (tag: string) => ReleaseState,
 *   publishRelease: (release: NewRelease) => void,
 *   markReleased: (number: number) => void,
 * }} ReleaseGithub
 * @typedef {{ readFileAt: (commit: string, path: string) => string | undefined }} ReleaseGit
 * @typedef {{ github: ReleaseGithub, git: ReleaseGit, repository: string,
 *   writeNotes: (markdown: string) => void, log: (line: string) => void }} PublishDeps
 */

/**
 * @param {readonly string[]} argv
 * @param {PublishDeps} deps
 * @returns {void} throws when a release cannot be published
 */
export function runPublishRelease(argv, deps) {
  const rehearsed = rehearsedNumber(argv)
  if (rehearsed !== undefined) {
    rehearsePullRequest(deps.github.findPullRequest(rehearsed), deps)
    return
  }
  const waiting = deps.github.findWaitingPullRequests()
  if (waiting.length === 0) {
    deps.log('No merged release pull request is waiting')
  }
  for (const pullRequest of waiting) {
    publishPullRequest(pullRequest, deps)
  }
}

/**
 * A real run takes no argument, so anything but a whole rehearsal request is an error.
 *
 * @param {readonly string[]} argv
 * @returns {number | undefined} undefined for a real run
 */
function rehearsedNumber(argv) {
  if (argv.length === 0) return undefined
  const [flag, value, ...rest] = argv
  const unknown = flag === REHEARSE_FLAG ? rest[0] : flag
  if (unknown !== undefined) {
    throw new Error(`Unknown argument: ${unknown}`)
  }
  if (!PULL_REQUEST_NUMBER.test(value ?? '')) {
    throw new Error(`Give the number of a merged release pull request after ${REHEARSE_FLAG}`)
  }
  return Number(value)
}

/**
 * Shows what a real run would publish, and writes nothing to GitHub.
 *
 * @param {MergedPullRequest} pullRequest
 * @param {PublishDeps} deps
 */
function rehearsePullRequest(pullRequest, deps) {
  const found = readRelease(pullRequest, deps)
  const { tag, notes, omitted, fullList } = found.release
  deps.writeNotes(notes)
  deps.log('Rehearsal: nothing is published')
  deps.log(`${tag} at ${pullRequest.mergeCommit}, from pull request #${pullRequest.number}`)
  deps.log(
    `Notes: ${Buffer.byteLength(notes)} of ${NOTES_LIMIT_BYTES} bytes, ${omitted} entries left to the full list`,
  )
  deps.log(`Attached file: ${fullList.name}, ${Buffer.byteLength(fullList.text)} bytes`)
  deps.log(describeState(found))
}

/** @param {ReleaseState} state */
function describeState({ published, tagCommit }) {
  if (published) return 'The release is already published'
  return tagCommit === undefined
    ? 'The release does not exist yet'
    : 'The tag exists without a release'
}

/**
 * @param {MergedPullRequest} pullRequest
 * @param {PublishDeps} deps
 */
function publishPullRequest(pullRequest, deps) {
  const { number, mergeCommit } = pullRequest
  const { release, published } = readRelease(pullRequest, deps)
  const { tag, notes, fullList } = release
  if (!published) {
    deps.github.publishRelease({ tag, commit: mergeCommit, notes, fullList })
  }
  deps.github.markReleased(number)
  deps.log(
    published ? `${tag} is already published` : `Published ${tag} from pull request #${number}`,
  )
}

/**
 * Everything a run finds out about a release before it writes anything.
 *
 * @param {MergedPullRequest} pullRequest
 * @param {PublishDeps} deps
 */
function readRelease(pullRequest, { github, git, repository }) {
  const release = prepareRelease({
    readFile: (path) => git.readFileAt(pullRequest.mergeCommit, path),
    repository,
  })
  const { published, tagCommit } = github.findRelease(release.tag)
  requireTagOnMergeCommit({ tag: release.tag, tagCommit }, pullRequest)
  return { release, published, tagCommit }
}

/**
 * A tag that does not exist yet passes: publishing the release makes it.
 *
 * @param {{ tag: string, tagCommit: string | undefined }} found
 * @param {MergedPullRequest} pullRequest
 */
function requireTagOnMergeCommit({ tag, tagCommit }, { number, mergeCommit }) {
  if (tagCommit !== undefined && tagCommit !== mergeCommit) {
    throw new Error(
      `The tag ${tag} is on commit ${tagCommit}, not on ${mergeCommit}, the merge commit of pull request #${number}`,
    )
  }
}
