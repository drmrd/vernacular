import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PENDING_LABEL = 'autorelease: pending'
const TAGGED_LABEL = 'autorelease: tagged'
const FULL_LIST_TITLE = 'Full list of changes'

// Read by label through GraphQL: `gh pr list --label` asks the search index, which can lag behind a merge.
const WAITING_QUERY = `query($owner:String!,$name:String!,$label:String!){
  repository(owner:$owner,name:$name){
    pullRequests(states:MERGED,baseRefName:"main",labels:[$label],first:50,orderBy:{field:CREATED_AT,direction:ASC}){nodes{number title mergeCommit{oid}}}
  }
}`
const PULL_REQUEST_QUERY = `query($owner:String!,$name:String!,$number:Int!){
  repository(owner:$owner,name:$name){
    pullRequest(number:$number){number title mergeCommit{oid}}
  }
}`
const RELEASE_QUERY = `query($owner:String!,$name:String!,$tag:String!,$ref:String!){
  repository(owner:$owner,name:$name){
    release(tagName:$tag){isDraft} object(expression:$ref){oid}
  }
}`

/** @typedef {(args: readonly string[]) => string} RunGh */

/**
 * @param {{ runGh: RunGh, repository: string }} input
 * @returns {import('./publish-release.mjs').ReleaseGithub}
 */
export function releaseGithub({ runGh, repository }) {
  const queryRepository = repositoryQuery(runGh, repository)
  return {
    findWaitingPullRequests: () =>
      queryRepository(WAITING_QUERY, ['-f', `label=${PENDING_LABEL}`]).pullRequests.nodes.map(
        mergedPullRequest,
      ),
    findPullRequest: (number) => {
      const { pullRequest } = queryRepository(PULL_REQUEST_QUERY, ['-F', `number=${number}`])
      if (!pullRequest?.mergeCommit) {
        throw new Error(`Pull request #${number} is not merged`)
      }
      return mergedPullRequest(pullRequest)
    },
    findRelease: (tag) => {
      const variables = ['-f', `tag=${tag}`, '-f', `ref=refs/tags/${tag}^{commit}`]
      const { release, object } = queryRepository(RELEASE_QUERY, variables)
      return { published: release?.isDraft === false, tagCommit: object?.oid }
    },
    publishRelease: (release) => createRelease(release, { runGh, repository }),
    markReleased: (number) => {
      const path = `repos/${repository}/issues/${number}/labels`
      // In this order, a run that stops in between still finds the pull request again.
      runGh(['api', '--method', 'POST', path, '-f', `labels[]=${TAGGED_LABEL}`])
      runGh(['api', '--method', 'DELETE', `${path}/${encodeURIComponent(PENDING_LABEL)}`])
    },
  }
}

/**
 * @param {RunGh} runGh
 * @param {string} repository
 */
function repositoryQuery(runGh, repository) {
  const [owner, name] = repository.split('/')
  const target = ['-f', `owner=${owner}`, '-f', `name=${name}`]
  /**
   * @param {string} query
   * @param {readonly string[]} variables
   */
  return (query, variables) =>
    JSON.parse(runGh(['api', 'graphql', '-f', `query=${query}`, ...target, ...variables])).data
      .repository
}

/**
 * @param {{ number: number, title: string, mergeCommit: { oid: string } }} node
 * @returns {import('./publish-release.mjs').MergedPullRequest}
 */
function mergedPullRequest({ number, title, mergeCommit }) {
  return { number, title, mergeCommit: mergeCommit.oid }
}

/**
 * @param {import('./publish-release.mjs').NewRelease} release
 * @param {{ runGh: RunGh, repository: string }} github
 */
function createRelease({ tag, commit, notes, fullList }, { runGh, repository }) {
  const folder = mkdtempSync(join(tmpdir(), 'release-'))
  try {
    const notesPath = join(folder, 'notes.md')
    const fullListPath = join(folder, fullList.name)
    writeFileSync(notesPath, notes)
    writeFileSync(fullListPath, fullList.text)
    const attachedFile = `${fullListPath}#${FULL_LIST_TITLE}`
    const options = ['--repo', repository, '--title', tag, '--notes-file', notesPath]
    runGh(['release', 'create', tag, attachedFile, ...options, '--target', commit])
  } finally {
    rmSync(folder, { recursive: true })
  }
}
