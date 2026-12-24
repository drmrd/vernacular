/**
 * @typedef {{ title: string, entries: string[] }} ChangeGroup   title without '### '; entries keep '* '
 * @typedef {{ heading: string, text: string, groups: ChangeGroup[] }} ChangelogSection
 *   text is the whole section, heading included, trimmed
 */

const VERSION_SECTION_START = /^(?=## (?:\[|\d))/m
const GROUP_HEADING_MARK = /^### /m
const ENTRY_MARK = '* '
const ENTRY_START = /^(?=\* )/m
const LINES_AFTER_THE_FIRST = /\n.*/s

/**
 * @param {string} changelog
 * @param {string} version
 * @returns {ChangelogSection}
 */
export function changelogSection(changelog, version) {
  const section = changelog
    .split(VERSION_SECTION_START)
    .find((candidate) => isSectionOf(candidate, version))
  if (section === undefined) {
    throw new Error(`CHANGELOG.md has no section for version ${version}`)
  }
  const text = section.trim()
  return { heading: firstLine(text), text, groups: changeGroups(text) }
}

/**
 * The first release has a heading without a link, so its version has no brackets.
 *
 * @param {string} section
 * @param {string} version
 */
function isSectionOf(section, version) {
  return section.startsWith(`## [${version}]`) || section.startsWith(`## ${version} `)
}

/**
 * @param {string} sectionText
 * @returns {ChangeGroup[]}
 */
function changeGroups(sectionText) {
  const [, ...groupTexts] = sectionText.split(GROUP_HEADING_MARK)
  return groupTexts.map((groupText) => ({
    title: firstLine(groupText),
    entries: groupEntries(groupText),
  }))
}

/** @param {string} groupText */
function groupEntries(groupText) {
  return groupText
    .split(ENTRY_START)
    .filter((part) => part.startsWith(ENTRY_MARK))
    .map((entry) => entry.trimEnd())
}

/** @param {string} text */
function firstLine(text) {
  return text.replace(LINES_AFTER_THE_FIRST, '')
}
