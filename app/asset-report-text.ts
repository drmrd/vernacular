import { groupedNumber } from './grouped-number'

/** The sentence that follows a count of the assets a project uses and does not have. */
function shownAsMissingText(count: number): string {
  return count === 1 ? 'It shows as missing.' : 'They show as missing.'
}

/** The sentence for an opened file that lacked some of the assets its project uses. */
export function importMissingAssetsText(count: number): string {
  const lacked = `The file did not include ${groupedNumber(count)} of the assets this project uses.`
  return `${lacked} ${shownAsMissingText(count)}`
}

/** The sentence for assets that the browser did not store, true for each cause of the refusal. */
export function importUnstoredAssetsText(count: number): string {
  const refused = `This browser could not store ${groupedNumber(count)} of the assets this project uses.`
  return `${refused} Its storage may be full. ${shownAsMissingText(count)}`
}

/** The sentence for a copy opened as a new project that lacks some of the assets its project uses. */
export function missingAssetsText(count: number): string {
  const lacked = `Vernacular could not find ${groupedNumber(count)} of the assets this project uses.`
  return `${lacked} ${shownAsMissingText(count)}`
}

/** The sentence for an export that left out some of the assets its project uses. */
export function exportMissingAssetsText(count: number): string {
  const left = `The export does not include ${groupedNumber(count)}`
  return count === 1
    ? `${left} asset, because this browser does not have it.`
    : `${left} assets, because this browser does not have them.`
}
