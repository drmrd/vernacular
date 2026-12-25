import { prepareRelease } from './prepare-release.mjs'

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
  const waiting = deps.github.findWaitingPullRequests()
  if (waiting.length === 0) {
    deps.log('No merged release pull request is waiting')
  }
  for (const pullRequest of waiting) {
    publishPullRequest(pullRequest, deps)
  }
}

/**
 * @param {MergedPullRequest} pullRequest
 * @param {PublishDeps} deps
 */
function publishPullRequest({ number, mergeCommit }, { github, git, repository, log }) {
  const { tag, notes, fullList } = prepareRelease({
    readFile: (path) => git.readFileAt(mergeCommit, path),
    repository,
  })
  const { published, tagCommit } = github.findRelease(tag)
  if (tagCommit !== undefined && tagCommit !== mergeCommit) {
    throw new Error(
      `The tag ${tag} is on commit ${tagCommit}, not on ${mergeCommit}, the merge commit of pull request #${number}`,
    )
  }
  if (!published) {
    github.publishRelease({ tag, commit: mergeCommit, notes, fullList })
  }
  github.markReleased(number)
  log(published ? `${tag} is already published` : `Published ${tag} from pull request #${number}`)
}
