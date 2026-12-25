import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { releaseGit } from './release-git.mjs'
import { scratchRepository } from './release-test-support.mjs'

const UNKNOWN_COMMIT = 'f'.repeat(40)
const SUMMARY_PATH = 'docs/release-notes/0.6.0.md'
// Twice the output that a child process may give by default.
const LARGE_TEXT = `${'* add a fenêtre à guillotine\n'.repeat(75_000)}the end\n`

const cwd = mkdtempSync(join(tmpdir(), 'release-git-'))
let olderCommit
let newerCommit

beforeAll(() => {
  vi.stubEnv('GIT_DIR', undefined)
  vi.stubEnv('GIT_WORK_TREE', undefined)
  const commit = scratchRepository(cwd)
  olderCommit = commit({ 'package.json': '{ "version": "0.5.0" }\n' })
  newerCommit = commit({
    'package.json': '{ "version": "0.6.0" }\n',
    [SUMMARY_PATH]: 'Bay windows.\n',
    'CHANGELOG.md': LARGE_TEXT,
  })
})

afterAll(() => {
  vi.unstubAllEnvs()
  rmSync(cwd, { recursive: true, force: true })
})

describe('reading the files of a commit with git', () => {
  const read = (commit, path) => releaseGit({ cwd }).readFileAt(commit, path)

  it('gives the text a file had at the commit, not the text it has now', () => {
    expect(read(olderCommit, 'package.json')).toBe('{ "version": "0.5.0" }\n')
    expect(read(newerCommit, 'package.json')).toBe('{ "version": "0.6.0" }\n')
  })

  it('gives undefined for a file that the commit does not hold', () => {
    expect(read(olderCommit, SUMMARY_PATH)).toBeUndefined()
    expect(read(newerCommit, SUMMARY_PATH)).toBe('Bay windows.\n')
  })

  it('throws for a commit that the repository does not know', () => {
    expect(() => read(UNKNOWN_COMMIT, 'package.json')).toThrow()
  })

  it('gives a file of 2 MB whole', () => {
    const text = read(newerCommit, 'CHANGELOG.md')

    expect(Buffer.byteLength(text, 'utf8')).toBe(Buffer.byteLength(LARGE_TEXT, 'utf8'))
    expect(text.endsWith('the end\n')).toBe(true)
  })
})
