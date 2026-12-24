import { appendFileSync } from 'node:fs'

export const DEFAULT_REPOSITORY = 'drmrd/vernacular'

/**
 * @param {Record<string, string | undefined>} env
 * @param {(text: string) => void} print used outside a GitHub Actions job, which has no job summary
 * @returns {(markdown: string) => void}
 */
export function jobSummaryWriter(env, print) {
  const summaryPath = env.GITHUB_STEP_SUMMARY
  if (!summaryPath) return print
  return (markdown) => appendFileSync(summaryPath, markdown)
}

/**
 * @param {string} title
 * @param {string} message
 * @returns {string}
 */
export function errorLine(title, message) {
  return commandLine('error', title, message)
}

/**
 * @param {string} title
 * @param {string} message
 * @returns {string}
 */
export function warningLine(title, message) {
  return commandLine('warning', title, message)
}

/**
 * A GitHub Actions command ends at the first newline, so line breaks are written as escapes.
 *
 * @param {'error' | 'warning'} command
 * @param {string} title
 * @param {string} message
 */
function commandLine(command, title, message) {
  const escaped = message
    .trim()
    .replaceAll('%', '%25')
    .replaceAll('\r', '%0D')
    .replaceAll('\n', '%0A')
  return `::${command} title=${title}::${escaped}`
}
