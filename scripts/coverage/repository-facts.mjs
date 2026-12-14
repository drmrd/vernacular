// scripts/coverage/repository-facts.mjs
//
// Pure helpers that turn raw repository data (tracked paths, source texts, the
// resolved Vite config) into the facts the coverage gate checks exclusions
// against. Every returned path is repo-relative with forward slashes. No
// filesystem access: the caller reads the files and injects the glob matcher.

import { isAbsolute, posix, relative, sep } from 'node:path'

import { anyModuleSpecifiers, resolveSpecifier } from '../../tests/architecture/import-graph.ts'
import { LAYERS } from '../ci/layers.mjs'

const SOURCE_ROOTS = [...LAYERS, 'src']

/**
 * Maps each imported file to the sorted, unique files that import it.
 * @param {Map<string, string>} sources repo-relative path to file text
 * @returns {Map<string, string[]>}
 */
export function importIndex(sources) {
  /** @type {Map<string, Set<string>>} */
  const importers = new Map()
  for (const [path, text] of sources) {
    for (const specifier of anyModuleSpecifiers(path, text)) {
      const target = resolveSpecifier(path, specifier, sources)
      if (target !== undefined) {
        importers.set(target, (importers.get(target) ?? new Set()).add(path))
      }
    }
  }
  return new Map([...importers].map(([target, paths]) => [target, [...paths].sort()]))
}

/**
 * @param {string | string[] | Record<string, string> | undefined} value
 * @returns {string[]}
 */
function pathsOf(value) {
  if (value === undefined) {
    return []
  }
  return typeof value === 'string' ? [value] : Object.values(value)
}

/**
 * @param {string} path
 * @param {string} root
 * @returns {string}
 */
function repoRelative(path, root) {
  const local = isAbsolute(path) ? relative(root, path) : path
  return local.split(sep).join(posix.sep)
}

/**
 * The build inputs and the test setup files of a resolved Vite config.
 * @param {{ build?: { rollupOptions?: { input?: string | string[] | Record<string, string> } }, test?: { setupFiles?: string | string[] } }} config
 * @param {string} root absolute repository root
 * @returns {{ buildInputs: string[], setupFiles: string[] }}
 */
export function viteFacts(config, root) {
  return {
    buildInputs: pathsOf(config.build?.rollupOptions?.input).map((path) => repoRelative(path, root)),
    setupFiles: pathsOf(config.test?.setupFiles).map((path) => repoRelative(path, root)),
  }
}

/**
 * @param {string[]} paths
 * @param {string[]} patterns
 * @param {(path: string, pattern: string) => boolean} isMatch
 * @returns {string[]}
 */
export function helperFilesOf(paths, patterns, isMatch) {
  return paths.filter((path) => patterns.some((pattern) => isMatch(path, pattern)))
}

/**
 * @param {string[]} paths
 * @returns {string[]}
 */
export function trackedSourcesOf(paths) {
  return paths.filter((path) => path.trim() !== '' && SOURCE_ROOTS.includes(path.split('/')[0]))
}
