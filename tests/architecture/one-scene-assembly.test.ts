// @vitest-environment node
// readLayerSources reads the layer directories through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))

// The scene view owns the reconciler and the release of what it retires, so the bridge assembles
// the 3D scene through the view alone and never reaches past it.
const NAMES_BEHIND_THE_VIEW: readonly string[] = [
  'createFramedSceneReconciler',
  'releaseRetired',
  'setGroundAppearance',
  'setSurfaceImages',
]

const HARNESS_VIEW_PATH = 'bridge/react/scene-harness-view.tsx'

// The scene view is the one assembly of the 3D scene: the second one, the scene builder with its
// framed wrapper and per-element sub-groups, is gone, and tests draw through the view as well.
const REMOVED_ASSEMBLY_PATTERNS: readonly RegExp[] = [
  /\bbuildScene\(/,
  /\bbuildFramedScene\b/,
  /\bbuildRoomSubgroup\b/,
  /\bbuildOpeningSubgroup\b/,
  /\bbuildFurnitureSubgroup\b/,
  /\bbuildWallSubgroup\b/,
]
const REMOVED_ENGINE_EXPORTS: readonly string[] = [
  'buildScene',
  'buildFramedScene',
  'buildRoomSubgroup',
  'buildOpeningSubgroup',
  'buildFurnitureSubgroup',
  'buildWallSubgroup',
  'createFramedSceneReconciler',
]
const RECONCILER_PATTERN = /\bcreateFramedSceneReconciler\b/
const SCENE_VIEW_DIRECTORY = 'engine/scene-view/'
const SCENE_BUILDER_PATH = 'engine/scene/build-scene.ts'
const ENGINE_ENTRY_PATH = 'engine/index.ts'
const THIS_FILE = 'tests/architecture/one-scene-assembly.test.ts'
const DIRECTORIES_BEYOND_LAYERS = ['tests', 'src', 'e2e']
const SOURCE_FILE_PATTERN = /\.tsx?$/

const BRIDGE_DIRECTORY = 'bridge/'
const TEST_ASSET_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)testing\//

function isBridgeSource(path: string): boolean {
  return path.startsWith(BRIDGE_DIRECTORY) && !TEST_ASSET_PATTERN.test(path)
}

/** Every `path: name` pair where a bridge source names one of `names` as a whole word. */
function bridgeSourcesNaming(
  sources: ReadonlyMap<string, string>,
  names: readonly string[],
): string[] {
  return [...sources]
    .filter(([path]) => isBridgeSource(path))
    .flatMap(([path, text]) =>
      names
        .filter((name) => new RegExp(`\\b${name}\\b`).test(text))
        .map((name) => `${path}: ${name}`),
    )
    .sort()
}

/** The layer sources plus every source file under the test, entry, and end-to-end folders. */
function readAllSources(): Map<string, string> {
  const sources = readLayerSources(repositoryRoot)
  for (const directory of DIRECTORIES_BEYOND_LAYERS) {
    const entries = readdirSync(join(repositoryRoot, directory), {
      recursive: true,
      encoding: 'utf8',
    })
    for (const entry of entries.filter((name) => SOURCE_FILE_PATTERN.test(name))) {
      const path = posix.join(directory, entry.split('\\').join('/'))
      sources.set(path, readFileSync(join(repositoryRoot, path), 'utf8'))
    }
  }
  sources.delete(THIS_FILE)
  return sources
}

/** Every `path: pattern` pair where a source matches one of `patterns`. */
function sourcesMatching(
  sources: ReadonlyMap<string, string>,
  patterns: readonly RegExp[],
): string[] {
  return [...sources]
    .flatMap(([path, text]) =>
      patterns.filter((pattern) => pattern.test(text)).map((pattern) => `${path}: ${pattern}`),
    )
    .sort()
}

describe('one scene assembly', () => {
  it('reports a bridge source that names the reconciler behind the view, and skips its tests', () => {
    const sources = new Map([
      ['bridge/react/sample.ts', 'const reconciler = createFramedSceneReconciler(options)\n'],
      ['bridge/react/sample.test.ts', 'reconciler.releaseRetired(scene)\n'],
      ['bridge/react/sample-test-support.ts', 'reconciler.setSurfaceImages(images)\n'],
    ])

    expect(bridgeSourcesNaming(sources, NAMES_BEHIND_THE_VIEW)).toEqual([
      'bridge/react/sample.ts: createFramedSceneReconciler',
    ])
  })

  it('keeps every bridge source to the scene view, naming no reconciler call behind it', () => {
    const sources = readLayerSources(repositoryRoot)

    expect(bridgeSourcesNaming(sources, NAMES_BEHIND_THE_VIEW)).toEqual([])
  })

  it('builds the harness scene through the scene view, not the framed scene function', () => {
    const sources = readLayerSources(repositoryRoot)
    const harnessSources = new Map([...sources].filter(([path]) => path === HARNESS_VIEW_PATH))

    expect(harnessSources.size).toBe(1)
    expect(bridgeSourcesNaming(harnessSources, ['buildFramedScene'])).toEqual([])
  })

  it('has no scene builder module beside the scene view', () => {
    expect(existsSync(join(repositoryRoot, SCENE_BUILDER_PATH))).toBe(false)
  })

  it('names no call of the removed assembly in any source, test assets included', () => {
    expect(sourcesMatching(readAllSources(), REMOVED_ASSEMBLY_PATTERNS)).toEqual([])
  })

  it('names the reconciler nowhere outside the scene view, test assets included', () => {
    const outsideTheView = new Map(
      [...readAllSources()].filter(([path]) => !path.startsWith(SCENE_VIEW_DIRECTORY)),
    )

    expect(sourcesMatching(outsideTheView, [RECONCILER_PATTERN])).toEqual([])
  })

  it('exports the scene view from the engine and none of the removed names', () => {
    const entry = readFileSync(join(repositoryRoot, ENGINE_ENTRY_PATH), 'utf8')
    const exported = (name: string) => new RegExp(`\\b${name}\\b`).test(entry)

    expect(exported('createSceneView')).toBe(true)
    expect(REMOVED_ENGINE_EXPORTS.filter(exported)).toEqual([])
  })
})
