// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  anyModuleSpecifiers,
  filesImportingNames,
  readLayerSources,
  resolveSpecifier,
} from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const sources = readLayerSources(repositoryRoot)

const DRAWERS: readonly string[] = [
  'editor/plan/draw-plan-primitives.ts',
  'editor/plan/draw-plan-primitive-emphasis.ts',
  'editor/plan/plan-primitive-inks.ts',
  'core/export/svg/svg-plan-primitives.ts',
  'core/export/svg/svg-plan-palette.ts',
]

const CORE_INDEX = 'core/index.ts'
const KIND_NAME_PATTERN = /\b(\w+Kind|BUILTIN_ELEMENT_KINDS)\b/g
// Each of these is an element kind value or a type of the kind vocabulary; the vocabulary may be named.
const KIND_VOCABULARY_NAMES: ReadonlySet<string> = new Set([
  'ElementKind',
  'ElementKindRegistry',
  'createElementKindRegistry',
])

const SVG_DIRECTORY = 'core/export/svg/'
const KIND_MODULE_PATTERN = /^(.*)-kind\.ts$/
// The vocabulary every kind is written in, not a kind: the drawers may name its types.
const KIND_VOCABULARY = 'core/elements/element-kind.ts'
const NOT_PRODUCTION_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)__tests__\//

/** Each kind module, and the file beside it that holds the plan primitives of that kind. */
function kindFiles(): string[] {
  return [...sources.keys()]
    .filter((path) => KIND_MODULE_PATTERN.test(path) && path !== KIND_VOCABULARY)
    .flatMap((path) => [path, `${path.replace(KIND_MODULE_PATTERN, '$1')}-plan-primitives.ts`])
}

/** The kind files that `path` imports or re-exports from, by relative specifier. */
function kindFilesImportedBy(path: string, forbidden: ReadonlySet<string>): string[] {
  return anyModuleSpecifiers(path, sources.get(path) ?? '')
    .map((specifier) => resolveSpecifier(path, specifier, sources))
    .filter((target): target is string => target !== undefined && forbidden.has(target))
}

/** The kind values `core/index.ts` exports by name, which the editor reaches through `../../core`. */
function kindNamesExportedByCore(): string[] {
  const exportedKinds = (sources.get(CORE_INDEX) ?? '')
    .split('\n')
    .filter(
      (line) => /^export\s*\{[^}]*\b\w+Kind\b/.test(line) || /BUILTIN_ELEMENT_KINDS/.test(line),
    )
    .flatMap((line) => line.match(KIND_NAME_PATTERN) ?? [])
  return [...new Set(exportedKinds)].filter(
    (name) =>
      /^[a-z]\w*Kind$|^BUILTIN_ELEMENT_KINDS$/.test(name) && !KIND_VOCABULARY_NAMES.has(name),
  )
}

function productionFilesUnder(directory: string): string[] {
  return [...sources.keys()].filter(
    (path) => path.startsWith(directory) && !NOT_PRODUCTION_PATTERN.test(path),
  )
}

describe('the two plan drawers', () => {
  const forbidden = new Set(kindFiles().filter((path) => sources.has(path)))

  it('finds the kinds of the built-in elements to keep out', () => {
    expect([...forbidden]).toEqual(
      expect.arrayContaining([
        'core/scene/roof-kind.ts',
        'core/scene/roof-plan-primitives.ts',
        'core/scene/chimney-kind.ts',
        'core/scene/chimney-plan-primitives.ts',
      ]),
    )
    expect(posix.basename(KIND_VOCABULARY)).toBe('element-kind.ts')
    expect(sources.has(KIND_VOCABULARY)).toBe(true)
  })

  it.each(DRAWERS)('%s imports no kind and no plan primitive file of a kind', (drawer) => {
    expect(sources.has(drawer)).toBe(true)

    expect(kindFilesImportedBy(drawer, forbidden)).toEqual([])
  })

  it('names every built-in kind value exported by core to keep out', () => {
    expect(kindNamesExportedByCore()).toEqual(
      expect.arrayContaining(['chimneyKind', 'roofKind', 'porchKind', 'BUILTIN_ELEMENT_KINDS']),
    )
  })

  it.each(DRAWERS.filter((path) => path.startsWith('editor/')))(
    '%s imports no kind by name through the core index',
    (drawer) => {
      const importers = filesImportingNames(sources, {
        layer: 'editor',
        names: kindNamesExportedByCore(),
        exempt: [...sources.keys()].filter((path) => path !== drawer),
      })

      expect(importers).toEqual([])
    },
  )

  it('has no production file under core/export/svg/ that imports a kind', () => {
    const files = productionFilesUnder(SVG_DIRECTORY)
    const kindImporters = files.filter((path) => kindFilesImportedBy(path, forbidden).length > 0)

    expect(files).toEqual(
      expect.arrayContaining(DRAWERS.filter((d) => d.startsWith(SVG_DIRECTORY))),
    )
    expect(kindImporters).toEqual([])
  })
})
