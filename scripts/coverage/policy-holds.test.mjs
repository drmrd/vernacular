// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { matchesGlob } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import viteConfig from '../../vite.config.ts'
import { parseCoveragePolicy, POLICY_PATH } from './coverage-policy.mjs'
import { exclusionFindings } from './exclusion-findings.mjs'
import { helperFilesOf, importIndex, trackedSourcesOf, viteFacts } from './repository-facts.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const SLOW_SCAN_MS = 60_000

const readText = (path) => readFileSync(`${ROOT}${path}`, 'utf8')
const exists = (path) => statSync(`${ROOT}${path}`, { throwIfNoEntry: false })?.isFile() === true
const loadPolicy = () => parseCoveragePolicy(JSON.parse(readText(POLICY_PATH)))
const trackedSources = () =>
  trackedSourcesOf(
    execFileSync('git', ['ls-files', '*.ts', '*.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n'),
  )

describe('the real coverage policy', () => {
  it('is a valid policy', () => {
    expect(loadPolicy().problems).toEqual([])
  })

  it(
    'keeps every exclusion and test helper pattern true to its stated reason, judged without measured totals',
    () => {
      const { policy } = loadPolicy()
      const sourceFiles = trackedSources()
      const importers = importIndex(new Map(sourceFiles.map((path) => [path, readText(path)])))
      const facts = viteFacts(viteConfig, ROOT)

      const findings = exclusionFindings(policy.exclusions, {
        exists,
        readText,
        buildInputs: () => facts.buildInputs,
        setupFiles: () => facts.setupFiles,
        importersOf: (file) => importers.get(file) ?? [],
        helperFiles: () => helperFilesOf(sourceFiles, policy.testHelperPatterns, matchesGlob),
        sourceFiles: () => sourceFiles,
        fileTotals: {},
        lineFloors: {},
        gatedLayers: [],
      })

      expect(findings).toEqual([])
    },
    SLOW_SCAN_MS,
  )
})
