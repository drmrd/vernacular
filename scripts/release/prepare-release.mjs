import { changelogSection } from './changelog-section.mjs'
import { composeReleaseNotes } from './release-notes.mjs'

/**
 * @typedef {(path: string) => string | undefined} ReadReleaseFile   undefined when the file is absent
 * @typedef {{ version: string, tag: string, notes: string, omitted: number,
 *   summaryPath: string, hasSummary: boolean, fullList: { name: string, text: string } }} PreparedRelease
 */

/**
 * @param {{ readFile: ReadReleaseFile, repository: string }} input
 * @returns {PreparedRelease}
 */
export function prepareRelease({ readFile, repository }) {
  const { version } = JSON.parse(requiredFile(readFile, 'package.json'))
  const section = changelogSection(requiredFile(readFile, 'CHANGELOG.md'), version)
  const tag = `v${version}`
  const fullListName = `vernacular-${version}-changes.md`
  const summaryPath = `docs/release-notes/${version}.md`
  const summary = readFile(summaryPath) ?? ''
  const { text, omitted } = composeReleaseNotes({
    section,
    summary,
    fullListUrl: `https://github.com/${repository}/releases/download/${tag}/${fullListName}`,
  })
  return {
    version,
    tag,
    notes: text,
    omitted,
    summaryPath,
    hasSummary: summary.trim() !== '',
    fullList: {
      name: fullListName,
      text: `# Vernacular ${version}: full list of changes\n\n${section.text}\n`,
    },
  }
}

/**
 * @param {ReadReleaseFile} readFile
 * @param {string} path
 */
function requiredFile(readFile, path) {
  const text = readFile(path)
  if (text === undefined) {
    throw new Error(`${path} is missing`)
  }
  return text
}
