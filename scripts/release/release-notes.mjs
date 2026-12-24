export const NOTES_LIMIT_BYTES = 120_000
export const PUBLISHED_GROUP_TITLES = ['⚠ BREAKING CHANGES', 'Features', 'Bug fixes', 'Performance']

/**
 * @typedef {{ section: import('./changelog-section.mjs').ChangelogSection, summary?: string,
 *   fullListUrl: string }} NotesInput
 * @typedef {{ text: string, omitted: number }} ReleaseNotes  omitted: entries left out for length
 */

/**
 * @param {NotesInput} input
 * @returns {ReleaseNotes}
 */
export function composeReleaseNotes({ section, summary = '', fullListUrl }) {
  const blocks = [
    summary.trim(),
    section.heading,
    `These are the features, bug fixes, and performance changes. The [full list of changes](${fullListUrl}) is attached to this release.`,
    ...section.groups.filter(isPublished).map(renderGroup),
  ]
  return { text: `${blocks.filter(Boolean).join('\n\n')}\n`, omitted: 0 }
}

/** @param {import('./changelog-section.mjs').ChangeGroup} group */
function isPublished(group) {
  return PUBLISHED_GROUP_TITLES.includes(group.title)
}

/** @param {import('./changelog-section.mjs').ChangeGroup} group */
function renderGroup({ title, entries }) {
  return `### ${title}\n\n${entries.join('\n')}`
}
