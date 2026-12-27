import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { prepareRelease } from './prepare-release.mjs'
import { changelogText, releaseFiles } from './release-test-support.mjs'

const scriptPath = join(import.meta.dirname, 'preview-release-notes.mjs')
const changelog = changelogText([
  {
    version: '0.6.0',
    previous: '0.5.0',
    groups: [{ title: 'Features', entries: ['add a bay window'] }],
  },
])

describe('running the preview script file directly', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'preview-release-notes-direct-'))
  afterAll(() => rmSync(scratch, { recursive: true, force: true }))

  function runWithVersion(version, extraEnv = {}) {
    const cwd = mkdtempSync(join(scratch, 'files-'))
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ version }))
    writeFileSync(join(cwd, 'CHANGELOG.md'), changelog)
    const env = { ...process.env }
    delete env.GITHUB_STEP_SUMMARY
    delete env.GITHUB_REPOSITORY
    Object.assign(env, extraEnv)
    return spawnSync(process.execPath, [scriptPath], { cwd, env, encoding: 'utf8' })
  }

  function outputLines({ stdout, stderr }) {
    return `${stdout}\n${stderr}`.split('\n')
  }

  it('prints the notes of the files in the current folder, and exits 0', () => {
    const readFile = releaseFiles({ version: '0.6.0', changelog })
    const { notes } = prepareRelease({ readFile, repository: 'drmrd/vernacular' })

    const result = runWithVersion('0.6.0')

    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain(notes)
  })

  it('writes the notes for the repository of the environment to the job summary file', () => {
    const repository = 'a-fork-owner/vernacular'
    const summaryPath = join(scratch, 'summary.md')
    const readFile = releaseFiles({ version: '0.6.0', changelog })
    const { notes } = prepareRelease({ readFile, repository })

    const result = runWithVersion('0.6.0', {
      GITHUB_STEP_SUMMARY: summaryPath,
      GITHUB_REPOSITORY: repository,
    })

    expect(result.status).toBe(0)
    expect(readFileSync(summaryPath, 'utf8')).toContain(notes)
    expect(result.stdout).toMatch(/^Release notes for v0\.6\.0:/m)
    expect(result.stdout).not.toContain(notes)
  })

  it.each([
    ['names the missing section', '9.9.9', '9.9.9'],
    ['keeps a message of several lines on one line', '9.9%\n9', '9.9%25%0A9'],
  ])('exits 1 with an error annotation that %s, and no stack trace', (_, version, shown) => {
    const result = runWithVersion(version)

    expect(result.status).toBe(1)
    expect(outputLines(result)).toContain(
      `::error title=Release notes::CHANGELOG.md has no section for version ${shown}`,
    )
    expect(outputLines(result).filter((line) => /^\s+at /.test(line))).toEqual([])
  })
})
