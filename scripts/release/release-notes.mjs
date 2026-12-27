export const NOTES_LIMIT_BYTES = 120_000
const BREAKING_CHANGES_TITLE = '⚠ BREAKING CHANGES'
export const PUBLISHED_GROUP_TITLES = [
  BREAKING_CHANGES_TITLE,
  'Features',
  'Bug fixes',
  'Performance',
]

/**
 * @typedef {{ section: import('./changelog-section.mjs').ChangelogSection, summary?: string,
 *   fullListUrl: string, limitBytes?: number }} NotesInput   limitBytes defaults to NOTES_LIMIT_BYTES
 * @typedef {{ text: string, omitted: number }} ReleaseNotes  omitted: entries left out for length
 * @typedef {import('./changelog-section.mjs').ChangeGroup & { keptCount: number }} ShownGroup
 *   keptCount: how many of the entries, from the first one on, the notes show
 */

/**
 * @param {NotesInput} input
 * @returns {ReleaseNotes}
 */
export function composeReleaseNotes(input) {
  const groups = groupsWithinLimit(input)
  return {
    text: renderNotes(input, groups),
    omitted: groups.reduce((total, group) => total + omittedCount(group), 0),
  }
}

/**
 * @param {{ notes: string, omitted: number }} release
 * @returns {string} how much of the size limit the notes use, for a run to report
 */
export function describeNotesSize({ notes, omitted }) {
  return `${Buffer.byteLength(notes)} of ${NOTES_LIMIT_BYTES} bytes, ${omitted} entries left to the full list`
}

/**
 * Counts the bytes that each left-out entry saves, because rendering the notes again for each of
 * thousands of entries is too slow.
 *
 * @param {NotesInput} input
 * @returns {ShownGroup[]}
 */
function groupsWithinLimit(input) {
  const { section, fullListUrl, limitBytes = NOTES_LIMIT_BYTES } = input
  let groups = section.groups
    .filter(isPublished)
    .map((group) => ({ ...group, keptCount: group.entries.length }))
  let excessBytes = Buffer.byteLength(renderNotes(input, groups)) - limitBytes
  while (excessBytes > 0) {
    const longest = longestShortenableGroup(groups)
    if (longest === undefined) {
      throw new Error(
        `The summary and the breaking changes do not fit in release notes of ${limitBytes} bytes`,
      )
    }
    const shortened = { ...longest, keptCount: longest.keptCount - 1 }
    excessBytes +=
      linesBytes(moreLines(shortened, fullListUrl)) -
      linesBytes(moreLines(longest, fullListUrl)) -
      linesBytes([longest.entries[shortened.keptCount]])
    groups = groups.map((group) => (group === longest ? shortened : group))
  }
  return groups
}

/**
 * @param {ShownGroup[]} groups
 * @returns {ShownGroup | undefined} the later group at equal counts
 */
function longestShortenableGroup(groups) {
  const shortenable = groups.filter(
    ({ title, keptCount }) => title !== BREAKING_CHANGES_TITLE && keptCount > 0,
  )
  const longestCount = Math.max(...shortenable.map(({ keptCount }) => keptCount))
  return shortenable.findLast(({ keptCount }) => keptCount === longestCount)
}

/**
 * @param {NotesInput} input
 * @param {ShownGroup[]} groups
 */
function renderNotes({ section, summary = '', fullListUrl }, groups) {
  const blocks = [
    summary.trim(),
    section.heading,
    `These are the features, bug fixes, and performance changes. The [full list of changes](${fullListUrl}) is attached to this release.`,
    ...groups.map((group) => renderGroup(group, fullListUrl)),
  ]
  return `${blocks.filter(Boolean).join('\n\n')}\n`
}

/** @param {import('./changelog-section.mjs').ChangeGroup} group */
function isPublished(group) {
  return PUBLISHED_GROUP_TITLES.includes(group.title)
}

/**
 * @param {ShownGroup} group
 * @param {string} fullListUrl
 */
function renderGroup(group, fullListUrl) {
  const lines = [...group.entries.slice(0, group.keptCount), ...moreLines(group, fullListUrl)]
  return `### ${group.title}\n\n${lines.join('\n')}`
}

/**
 * @param {ShownGroup} group
 * @param {string} fullListUrl
 * @returns {string[]} no line when the group is whole
 */
function moreLines(group, fullListUrl) {
  const omitted = omittedCount(group)
  if (omitted === 0) return []
  const verb = omitted === 1 ? 'is' : 'are'
  return [`* ${omitted} more ${verb} in the [full list of changes](${fullListUrl}).`]
}

/** @param {ShownGroup} group */
function omittedCount({ entries, keptCount }) {
  return entries.length - keptCount
}

/** @param {string[]} lines */
function linesBytes(lines) {
  return lines.reduce((total, line) => total + Buffer.byteLength(`${line}\n`), 0)
}
