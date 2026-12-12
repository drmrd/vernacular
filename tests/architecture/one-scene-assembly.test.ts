// @vitest-environment node
// readLayerSources reads the layer directories through Node's fs module, which needs the node environment, not the project-wide jsdom.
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
})
