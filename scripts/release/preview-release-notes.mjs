#!/usr/bin/env node
// Shows the notes that the next release would publish, built from the files in the current folder
// (ADR-0305).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_REPOSITORY, errorLine, jobSummaryWriter, warningLine } from './command-output.mjs'
import { prepareRelease } from './prepare-release.mjs'
import { NOTES_LIMIT_BYTES } from './release-notes.mjs'

const ANNOTATION_TITLE = 'Release notes'

/**
 * @typedef {{ readFile: import('./prepare-release.mjs').ReadReleaseFile, repository: string,
 *   writeNotes: (markdown: string) => void, log: (line: string) => void }} PreviewDeps
 */

/**
 * @param {PreviewDeps} deps
 * @returns {void} throws when the notes cannot be built
 */
export function runPreviewReleaseNotes({ readFile, repository, writeNotes, log }) {
  const release = prepareRelease({ readFile, repository })
  writeNotes(release.notes)
  log(
    `Release notes for ${release.tag}: ${Buffer.byteLength(release.notes)} of ${NOTES_LIMIT_BYTES} bytes, ${release.omitted} entries left to the full list`,
  )
  if (!release.hasSummary) {
    log(warningLine(ANNOTATION_TITLE, `No summary. To add one, write ${release.summaryPath}.`))
  }
}

/**
 * @param {{ cwd: string, env: Record<string, string | undefined>, print: (text: string) => void }} input
 * @returns {PreviewDeps}
 */
export function defaultPreviewDeps({ cwd, env, print }) {
  return {
    readFile: (path) => readFileIfPresent(join(cwd, path)),
    repository: env.GITHUB_REPOSITORY ?? DEFAULT_REPOSITORY,
    writeNotes: jobSummaryWriter(env, print),
    log: print,
  }
}

/** @param {string} path */
function readFileIfPresent(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
}

const invokedPath = process.argv[1]
const isDirectInvocation =
  invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath

if (isDirectInvocation) {
  const print = (text) => console.log(text)
  try {
    runPreviewReleaseNotes(defaultPreviewDeps({ cwd: process.cwd(), env: process.env, print }))
  } catch (error) {
    print(errorLine(ANNOTATION_TITLE, error.message))
    process.exitCode = 1
  }
}
