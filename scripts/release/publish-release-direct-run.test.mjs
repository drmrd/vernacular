import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prepareRelease } from './prepare-release.mjs'
import { defaultPublishDeps, runPublishRelease } from './publish-release.mjs'
import {
  changelogText,
  releaseFiles,
  scratchRepository,
  withoutGitVariables,
} from './release-test-support.mjs'

const scriptPath = join(import.meta.dirname, 'publish-release.mjs')
const REPOSITORY = 'a-fork-owner/vernacular'
const TOKEN = 'token-of-this-test'
const PUBLISHED_LINE = 'Published v0.6.0 from pull request #1900'
const CALLS_OF_A_RUN = ['waiting', 'release', 'publish', 'add label', 'remove label']
const changelog = changelogText([
  {
    version: '0.6.0',
    previous: '0.5.0',
    groups: [{ title: 'Features', entries: ['add a bay window'] }],
  },
])
const { notes } = prepareRelease({
  readFile: releaseFiles({ version: '0.6.0', changelog }),
  repository: REPOSITORY,
})

// Stands in for `gh`: keeps each call in a file and answers the queries with canned JSON.
const FAKE_GH = `#!${process.execPath}
const { appendFileSync } = require('node:fs')
const args = process.argv.slice(2)
const { FAKE_GH_LOG, FAKE_GH_MERGE_COMMIT, FAKE_GH_PUBLISH_FAILS, GH_TOKEN } = process.env
appendFileSync(FAKE_GH_LOG, JSON.stringify({ args, token: GH_TOKEN }) + '\\n')
const pullRequest = (number) => ({ number, title: 'a release', mergeCommit: { oid: FAKE_GH_MERGE_COMMIT } })
const answers = {
  'pullRequests(': { pullRequests: { nodes: [pullRequest(1900)] } },
  'pullRequest(number': { pullRequest: pullRequest(1682) },
  'release(tagName': { release: null, object: null },
}
const query = args.find((arg) => arg.startsWith('query=')) ?? ''
const asked = Object.keys(answers).find((field) => query.includes(field))
if (args[0] === 'release' && FAKE_GH_PUBLISH_FAILS) {
  process.stderr.write('HTTP 422: Validation Failed\\nbody is too long\\n')
  process.exitCode = 1
} else {
  process.stdout.write(JSON.stringify(asked ? { data: { repository: answers[asked] } } : []))
}
`

const scratch = mkdtempSync(join(tmpdir(), 'publish-release-direct-'))
const bin = join(scratch, 'bin')
const cwd = join(scratch, 'repository')
let mergeCommit

beforeAll(() => {
  vi.stubEnv('GIT_DIR', undefined)
  vi.stubEnv('GIT_WORK_TREE', undefined)
  mkdirSync(bin)
  mkdirSync(cwd)
  writeFileSync(join(bin, 'gh'), FAKE_GH, { mode: 0o755 })
  const commit = scratchRepository(cwd)
  mergeCommit = commit({ 'package.json': '{ "version": "0.6.0" }\n', 'CHANGELOG.md': changelog })
  // HEAD and the working tree move on, so that only the merge commit holds the files of the release.
  commit({ 'package.json': '{ "version": "0.7.0" }\n', 'CHANGELOG.md': 'later text\n' })
})

afterAll(() => {
  vi.unstubAllEnvs()
  rmSync(scratch, { recursive: true, force: true })
})

/** An environment in which `gh` is the fake, and a real one would find no login. */
function fakeEnv(extraEnv = {}) {
  const log = join(mkdtempSync(join(scratch, 'calls-')), 'gh.jsonl')
  writeFileSync(log, '')
  const env = withoutGitVariables(process.env)
  delete env.GITHUB_STEP_SUMMARY
  Object.assign(env, {
    PATH: `${bin}${delimiter}${process.env.PATH}`,
    GITHUB_REPOSITORY: REPOSITORY,
    GH_TOKEN: TOKEN,
    GH_CONFIG_DIR: scratch,
    FAKE_GH_LOG: log,
    FAKE_GH_MERGE_COMMIT: mergeCommit,
    ...extraEnv,
  })
  const calls = () => readFileSync(log, 'utf8').split('\n').filter(Boolean).map(JSON.parse)
  return { env, calls }
}

function kindOfCall({ args }) {
  const text = args.join(' ')
  if (text.includes('pullRequests(')) return 'waiting'
  if (text.includes('pullRequest(number')) return 'pull request'
  if (text.includes('release(tagName')) return 'release'
  if (args[0] === 'release') return 'publish'
  if (args.includes('POST')) return 'add label'
  if (args.includes('DELETE')) return 'remove label'
  return text
}

function runScript(args, extraEnv) {
  const { env, calls } = fakeEnv(extraEnv)
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    env,
    encoding: 'utf8',
  })
  const lines = `${result.stdout}\n${result.stderr}`.split('\n')
  return { ...result, lines, calls: calls() }
}

describe('running the publish script file directly', () => {
  it('publishes the waiting release with gh, from the files of its merge commit', () => {
    const { status, lines, calls } = runScript([])

    expect(calls.map(kindOfCall)).toEqual(CALLS_OF_A_RUN)
    expect(status).toBe(0)
    expect(lines).toContain(PUBLISHED_LINE)
    expect(calls[2].args.slice(-2)).toEqual(['--target', mergeCommit])
    expect(calls[2].args).toContain(REPOSITORY)
    expect(calls.map((call) => call.token)).toEqual(calls.map(() => TOKEN))
  })

  it('exits 1 with one error annotation, and no stack trace, when gh cannot publish', () => {
    const { status, lines, calls } = runScript([], { FAKE_GH_PUBLISH_FAILS: '1' })

    expect(status).toBe(1)
    const annotations = lines.filter((line) => line.startsWith('::error title=Release::'))
    expect(annotations).toHaveLength(1)
    expect(annotations[0]).toContain('HTTP 422: Validation Failed%0Abody is too long')
    expect(lines.filter((line) => /^\s+at /.test(line))).toEqual([])
    expect(calls.map(kindOfCall)).toEqual(['waiting', 'release', 'publish'])
  })

  it('only reads from GitHub in a rehearsal', () => {
    const { status, stdout, calls } = runScript(['--rehearse', '1682'])

    expect(calls.map(kindOfCall)).toEqual(['pull request', 'release'])
    expect(status).toBe(0)
    expect(stdout).toContain('Rehearsal: nothing is published')
    expect(stdout).toContain(notes)
  })
})

describe('the dependencies of a publish run', () => {
  function publishDeps(extraEnv) {
    const { env, calls } = fakeEnv(extraEnv)
    const print = vi.fn()
    return { deps: defaultPublishDeps({ cwd, env, print }), calls, print }
  }

  it('reach gh through the given environment and git in the given folder', () => {
    const { deps, calls, print } = publishDeps()

    runPublishRelease([], deps)

    expect(calls().map(kindOfCall)).toEqual(CALLS_OF_A_RUN)
    expect(print).toHaveBeenCalledWith(PUBLISHED_LINE)
  })

  it('write the notes to the job summary file when the environment names one', () => {
    const summaryPath = join(scratch, 'summary.md')
    const { deps, print } = publishDeps({ GITHUB_STEP_SUMMARY: summaryPath })

    runPublishRelease(['--rehearse', '1682'], deps)

    expect(readFileSync(summaryPath, 'utf8')).toContain(notes)
    expect(print).not.toHaveBeenCalledWith(notes)
  })

  it('take the repository from the environment, or else release this project', () => {
    expect(publishDeps().deps.repository).toBe(REPOSITORY)
    expect(publishDeps({ GITHUB_REPOSITORY: undefined }).deps.repository).toBe('drmrd/vernacular')
  })
})
