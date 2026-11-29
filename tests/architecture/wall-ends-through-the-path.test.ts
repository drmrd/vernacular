// @vitest-environment node
// The rule reads a TypeScript program, which needs Node's fs module, not the project-wide jsdom.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type ts from 'typescript'
import {
  describeWallEndRead,
  findWallEndReads,
  programOfConfig,
  wallEndReadFiles,
  wallTypesDeclaredIn,
} from './wall-end-reads-test-support'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const PROGRAM_TIMEOUT_MS = 120_000

describe('wall ends are read through the wall path', () => {
  let program: ts.Program

  beforeAll(() => {
    program = programOfConfig(join(repositoryRoot, 'tsconfig.json'))
  }, PROGRAM_TIMEOUT_MS)

  it('finds the wall types it checks by, so an empty list means no reads', () => {
    expect(wallTypesDeclaredIn(program, repositoryRoot)).toEqual(['Wall'])
  })

  // The rule does not see an object spread, a computed key, a structural type, or a
  // destructuring assignment, so check those by hand in review.
  it(
    'finds no file that reads wall ends outside the wall path',
    () => {
      const reads = findWallEndReads(program, repositoryRoot)
      const message = `Wall ends read outside the wall path:\n${reads.map(describeWallEndRead).join('\n')}`
      expect(wallEndReadFiles(reads), message).toEqual([])
    },
    PROGRAM_TIMEOUT_MS,
  )
})

describe('programOfConfig', () => {
  let directory: string

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'wall-end-reads-'))
  })

  afterAll(() => {
    rmSync(directory, { recursive: true, force: true })
  })

  it('throws when the config file cannot be read', () => {
    expect(() => programOfConfig(join(directory, 'missing.json'))).toThrow(/missing\.json/)
  })

  it('throws when the config file is not valid JSON', () => {
    const path = join(directory, 'broken.json')
    writeFileSync(path, '{ "compilerOptions": { "strict": ')
    expect(() => programOfConfig(path)).toThrow(/broken\.json/)
  })

  it('throws when the config holds an option that does not exist', () => {
    const path = join(directory, 'tsconfig.json')
    writeFileSync(path, JSON.stringify({ compilerOptions: { target: 'not-a-target' } }))
    expect(() => programOfConfig(path)).toThrow(/target/i)
  })
})
