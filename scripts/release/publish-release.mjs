#!/usr/bin/env node
// Publishes the release of each merged release pull request that still waits for one, or rehearses
// the release of one pull request with --rehearse <number> (ADR-0305).

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { GIT_OUTPUT_LIMIT_BYTES } from '../policy-check/git-input.mjs'
import { DEFAULT_REPOSITORY, errorLine, jobSummaryWriter } from './command-output.mjs'
import { prepareRelease } from './prepare-release.mjs'
import { releaseGit } from './release-git.mjs'
import { releaseGithub } from './release-github.mjs'
import { describeNotesSize } from './release-notes.mjs'

const ANNOTATION_TITLE = 'Release'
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
  const { tag, notes, fullList } = found.release
  deps.writeNotes(notes)
  deps.log('Rehearsal: nothing is published')
  deps.log(`${tag} at ${pullRequest.mergeCommit}, from pull request #${pullRequest.number}`)
  deps.log(`Notes: ${describeNotesSize(found.release)}`)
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

/**
 * @param {{ cwd: string, env: Record<string, string | undefined>, print: (text: string) => void }} input
 * @returns {PublishDeps}
 */
export function defaultPublishDeps({ cwd, env, print }) {
  const repository = env.GITHUB_REPOSITORY ?? DEFAULT_REPOSITORY
  /** @param {readonly string[]} args */
  const runGh = (args) =>
    execFileSync('gh', args, { env, encoding: 'utf8', maxBuffer: GIT_OUTPUT_LIMIT_BYTES })
  return {
    github: releaseGithub({ runGh, repository }),
    git: releaseGit({ cwd }),
    repository,
    writeNotes: jobSummaryWriter(env, print),
    log: print,
  }
}

const invokedPath = process.argv[1]
const isDirectInvocation =
  invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath

if (isDirectInvocation) {
  const print = (text) => console.log(text)
  try {
    const deps = defaultPublishDeps({ cwd: process.cwd(), env: process.env, print })
    runPublishRelease(process.argv.slice(2), deps)
  } catch (error) {
    print(errorLine(ANNOTATION_TITLE, error.message))
    process.exitCode = 1
  }
}
