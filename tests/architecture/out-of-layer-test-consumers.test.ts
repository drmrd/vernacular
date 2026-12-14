// @vitest-environment node
// The scan reads the repository through Node fs, which needs the node environment, not the project-wide jsdom.
import { readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { anyModuleSpecifiers } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const LAYERS = ['core', 'storage', 'session', 'engine', 'bridge', 'editor', 'app']
const SKIPPED_TOP_LEVEL = new Set([...LAYERS, 'src', 'tests', 'e2e', 'node_modules', '.git'])
const UNIT_TEST_PATTERN = /\.test\.(ts|tsx|mjs)$/

function outOfLayerTestFiles(): string[] {
  const entries = readdirSync(repositoryRoot, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory() && !SKIPPED_TOP_LEVEL.has(entry.name))
    .flatMap((entry) =>
      readdirSync(join(repositoryRoot, entry.name), { recursive: true, encoding: 'utf8' })
        .map((name) => posix.join(entry.name, name.split('\\').join('/')))
        .filter((path) => UNIT_TEST_PATTERN.test(path) && !path.includes('node_modules/')),
    )
}

function layersImportedBy(path: string): string[] {
  const text = readFileSync(join(repositoryRoot, path), 'utf8')
  const targets = anyModuleSpecifiers(path, text)
    .filter((specifier) => specifier.startsWith('.'))
    .map((specifier) => posix.normalize(posix.join(posix.dirname(path), specifier)))
  return LAYERS.filter((layer) => targets.some((t) => t === layer || t.startsWith(`${layer}/`)))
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
