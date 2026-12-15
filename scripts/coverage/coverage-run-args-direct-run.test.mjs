import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const scriptPath = join(import.meta.dirname, 'coverage-run-args.mjs')
const BAD_INPUT_EXIT_CODE = 2

describe('coverage-run-args run as a command', () => {
  let workingDirectory

  beforeEach(() => {
    workingDirectory = mkdtempSync(join(tmpdir(), 'coverage-run-args-'))
  })

  afterEach(() => {
    rmSync(workingDirectory, { recursive: true, force: true })
  })

  function run() {
    return spawnSync(process.execPath, [scriptPath], { cwd: workingDirectory, encoding: 'utf8' })
  }

  function expectOneLineBadInputReport(result) {
    const lines = result.stderr.split('\n').filter((line) => line.trim() !== '')
    expect(result.status).toBe(BAD_INPUT_EXIT_CODE)
    expect(lines).toHaveLength(1)
    expect(result.stderr).not.toMatch(/^\s*at /m)
  }

  it('exits with the bad-input code and one stderr line when the policy file is missing', () => {
    expectOneLineBadInputReport(run())
  })

  it('exits with the bad-input code and one stderr line when the policy file is not valid JSON', () => {
    writeFileSync(join(workingDirectory, 'coverage-policy.json'), '{ not json')

    expectOneLineBadInputReport(run())
  })
})
