// @vitest-environment node
// The scan reads the repository through Node fs, which needs the node environment, not the project-wide jsdom.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { LAYERS } from '../../scripts/ci/layers.mjs'
import { anyModuleSpecifiers } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const SKIPPED_TOP_LEVEL = new Set([...LAYERS, 'src', 'tests', 'e2e'])
const UNIT_TEST_PATTERN = /\.test\.(ts|tsx|mjs)$/

function outOfLayerTestFiles(): string[] {
  const tracked = execFileSync('git', ['ls-files', '*.test.ts', '*.test.tsx', '*.test.mjs'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  })
  return tracked
    .split('\n')
    .filter(
      (path) => UNIT_TEST_PATTERN.test(path) && !SKIPPED_TOP_LEVEL.has(path.split('/')[0] ?? ''),
    )
}

function layersImportedBy(path: string): string[] {
  const text = readFileSync(join(repositoryRoot, path), 'utf8')
  const targets = anyModuleSpecifiers(path, text)
    .filter((specifier) => specifier.startsWith('.'))
    .map((specifier) => posix.normalize(posix.join(posix.dirname(path), specifier)))
  return LAYERS.filter((layer) =>
    targets.some((target) => target === layer || target.startsWith(`${layer}/`)),
  )
}

describe('unit tests outside the layer directories that import a layer', () => {
  it('are each listed as a consumer of every layer they import in ci-coupling.json', () => {
    const coupling = JSON.parse(readFileSync(join(repositoryRoot, 'ci-coupling.json'), 'utf8'))
    const consumers: Record<string, string[]> = coupling.layerConsumers ?? {}
    const uncovered = outOfLayerTestFiles().flatMap((path) =>
      layersImportedBy(path)
        .filter((layer) => !(consumers[layer] ?? []).some((dir) => path.startsWith(dir)))
        .map((layer) => `${path} imports ${layer}/ but no layerConsumers.${layer} entry covers it`),
    )

    expect(uncovered.sort()).toEqual([])
  })
})
