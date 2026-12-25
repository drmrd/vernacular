const REPOSITORY_URL = 'https://github.com/drmrd/vernacular'
const COMMIT = '5b5c00014316c7ef0bef8831ae5863ed22c05597'
const SHORT_COMMIT_LENGTH = 7
const DEFAULT_DATE = '2027-01-15'
const PREAMBLE = '# Changelog\n\nAll notable changes to Vernacular are tracked here.'

export const BREAKING_CHANGES_TITLE = '⚠ BREAKING CHANGES'

/** @typedef {{ title: string, entries: string[] }} FakeGroup   entries are texts without '* ' */
/**
 * A release without `previous` gets the heading without a link, as the first release has.
 * @typedef {{ version: string, previous?: string, date?: string, groups: FakeGroup[] }} FakeRelease
 */

/**
 * The line release-please writes for one commit.
 * @param {string} text
 * @returns {string}
 */
export function entryLine(text) {
  const shortCommit = COMMIT.slice(0, SHORT_COMMIT_LENGTH)
  return `* ${text} ([${shortCommit}](${REPOSITORY_URL}/commit/${COMMIT}))`
}

/** @param {FakeRelease} release */
function headingLine({ version, previous, date = DEFAULT_DATE }) {
  if (previous === undefined) return `## ${version} (${date})`
  return `## [${version}](${REPOSITORY_URL}/compare/v${previous}...v${version}) (${date})`
}

/** @param {FakeGroup} group */
function groupText({ title, entries }) {
  // A breaking change is the text of a commit footer, so release-please gives it no commit link.
  const line = title === BREAKING_CHANGES_TITLE ? (text) => `* ${text}` : entryLine
  return `### ${title}\n\n${entries.map(line).join('\n')}`
}

/** @param {FakeRelease} release */
function sectionText(release) {
  return [headingLine(release), ...release.groups.map(groupText)].join('\n\n\n')
}

/**
 * A changelog in the shape release-please writes.
 * @param {readonly FakeRelease[]} versions   newest first
 * @returns {string}
 */
export function changelogText(versions) {
  return `${[PREAMBLE, ...versions.map(sectionText)].join('\n\n')}\n`
}

/**
 * The files of a commit that a release reads. A part that is left out is a file that is absent.
 * @param {{ version?: string, summary?: string, changelog?: string }} parts
 *   version: the one in package.json; summary: the text of the summary of that version
 * @returns {import('./prepare-release.mjs').ReadReleaseFile}
 */
export function releaseFiles({ version, summary, changelog }) {
  const files = {
    'package.json': version && `${JSON.stringify({ name: 'vernacular', version }, null, 2)}\n`,
    'CHANGELOG.md': changelog,
    [`docs/release-notes/${version}.md`]: summary,
  }
  return (path) => files[path]
}

const UNRELEASED = { published: false, tagCommit: undefined }

/**
 * A GitHub that holds the given pull requests and keeps each writing call, in order, in `calls`.
 * A publish that is told to fail is kept too, so a test can see how far a run came.
 * `released` are merged pull requests that no longer wait: they are found by number only.
 *
 * @param {{ waiting?: import('./publish-release.mjs').MergedPullRequest[],
 *   released?: import('./publish-release.mjs').MergedPullRequest[],
 *   findRelease?: (tag: string) => import('./publish-release.mjs').ReleaseState,
 *   publishError?: Error }} [options]
 * @returns {import('./publish-release.mjs').ReleaseGithub & { calls: unknown[][] }}
 */
export function fakeGithub({
  waiting = [],
  released = [],
  findRelease = () => UNRELEASED,
  publishError,
} = {}) {
  const calls = []
  const merged = [...waiting, ...released]
  return {
    calls,
    findWaitingPullRequests: () => waiting,
    findPullRequest: (number) => merged.find((pullRequest) => pullRequest.number === number),
    findRelease,
    publishRelease: (release) => {
      calls.push(['publishRelease', release])
      if (publishError) throw publishError
    },
    markReleased: (number) => {
      calls.push(['markReleased', number])
    },
  }
}

/**
 * A git that knows only the given commits. It throws for any other, a branch name included.
 *
 * @param {Record<string, import('./prepare-release.mjs').ReadReleaseFile>} filesByCommit
 * @returns {import('./publish-release.mjs').ReleaseGit}
 */
export function fakeGit(filesByCommit) {
  return {
    readFileAt: (commit, path) => {
      const readFile = filesByCommit[commit]
      if (!readFile) throw new Error(`unknown commit ${commit}`)
      return readFile(path)
    },
  }
}
