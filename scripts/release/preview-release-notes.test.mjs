import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prepareRelease } from './prepare-release.mjs'
import { defaultPreviewDeps, runPreviewReleaseNotes } from './preview-release-notes.mjs'
import { changelogText, releaseFiles } from './release-test-support.mjs'

const REPOSITORY = 'drmrd/vernacular'
const NO_SUMMARY_WARNING =
  '::warning title=Release notes::No summary. To add one, write docs/release-notes/0.6.0.md.'

function changelogWith(entries) {
  const groups = [{ title: 'Features', entries }]
  return changelogText([{ version: '0.6.0', previous: '0.5.0', groups }])
}

const changelog = changelogWith(['add a café bay window'])
const longChangelog = changelogWith(
  Array.from({ length: 1500 }, (_, index) => `feature ${index + 1}`),
)

function preview(parts = {}) {
  const readFile = releaseFiles({ version: '0.6.0', changelog, ...parts })
  const writeNotes = vi.fn()
  const lines = []
  const log = (line) => lines.push(line)
  runPreviewReleaseNotes({ readFile, repository: REPOSITORY, writeNotes, log })
  return { writeNotes, lines, release: prepareRelease({ readFile, repository: REPOSITORY }) }
}

describe('runPreviewReleaseNotes', () => {
  it.each([
    ['fit whole', changelog],
    ['have to be shortened', longChangelog],
  ])('shows the notes and reports their size in bytes when they %s', (_, text) => {
    const { writeNotes, lines, release } = preview({ changelog: text })
    const bytes = Buffer.byteLength(release.notes, 'utf8')

    expect(writeNotes.mock.calls).toEqual([[release.notes]])
    expect(lines).toContain(
      `Release notes for v0.6.0: ${bytes} of 120000 bytes, ${release.omitted} entries left to the full list`,
    )
  })

  it('warns that there is no summary and says which file to write', () => {
    expect(preview().lines).toContain(NO_SUMMARY_WARNING)
  })

  it('does not warn when a summary was written', () => {
    const { lines } = preview({ summary: 'Bay windows arrive.\n' })

    expect(lines.filter((line) => line.startsWith('::warning'))).toEqual([])
  })

  it('throws, and shows no notes, when the changelog has no section for the version', () => {
    const readFile = releaseFiles({ version: '9.9.9', changelog })
    const writeNotes = vi.fn()
    const deps = { readFile, repository: REPOSITORY, writeNotes, log: vi.fn() }

    expect(() => runPreviewReleaseNotes(deps)).toThrow(
      'CHANGELOG.md has no section for version 9.9.9',
    )
    expect(writeNotes).not.toHaveBeenCalled()
  })
})

let folder
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'preview-release-notes-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

function depsFor(env) {
  const printed = []
  const deps = defaultPreviewDeps({ cwd: folder, env, print: (text) => printed.push(text) })
  return { deps, printed }
}

describe('defaultPreviewDeps reading the release files', () => {
  it('reads a file below the given folder', () => {
    mkdirSync(join(folder, 'docs', 'release-notes'), { recursive: true })
    writeFileSync(join(folder, 'docs', 'release-notes', '0.6.0.md'), 'Bay windows arrive.\n')

    const { deps } = depsFor({})

    expect(deps.readFile('docs/release-notes/0.6.0.md')).toBe('Bay windows arrive.\n')
  })

  it('gives undefined for a file that is absent', () => {
    expect(depsFor({}).deps.readFile('CHANGELOG.md')).toBeUndefined()
  })

  it('does not take a path that cannot be read for an absent file', () => {
    mkdirSync(join(folder, 'CHANGELOG.md'))

    const { deps } = depsFor({})

    expect(() => deps.readFile('CHANGELOG.md')).toThrow('EISDIR')
  })

  it.each([
    [{ GITHUB_REPOSITORY: 'a-fork-owner/vernacular' }, 'a-fork-owner/vernacular'],
    [{}, REPOSITORY],
  ])('takes the repository from the environment %o as %s', (env, repository) => {
    expect(depsFor(env).deps.repository).toBe(repository)
  })
})

describe('defaultPreviewDeps writing the preview', () => {
  it('appends the notes to the job summary file, and does not print them', () => {
    const summaryPath = join(folder, 'summary.md')
    writeFileSync(summaryPath, 'An earlier step.\n')
    const { deps, printed } = depsFor({ GITHUB_STEP_SUMMARY: summaryPath })

    deps.writeNotes('## The notes\n')

    expect(readFileSync(summaryPath, 'utf8')).toMatch(/^An earlier step\.\n[^]*## The notes\n/)
    expect(printed).toEqual([])
  })

  it('prints the notes when there is no job summary file', () => {
    const { deps, printed } = depsFor({})

    deps.writeNotes('## The notes\n')

    expect(printed.join('')).toContain('## The notes\n')
  })

  it('prints each log line, also when there is a job summary file', () => {
    const { deps, printed } = depsFor({ GITHUB_STEP_SUMMARY: join(folder, 'summary.md') })

    deps.log(NO_SUMMARY_WARNING)

    expect(printed.join('')).toContain(NO_SUMMARY_WARNING)
  })
})
