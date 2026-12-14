// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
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

// The shared operations of selection and hit testing: each one works on any element kind.
const SHARED_FILES: readonly string[] = [
  'core/elements/element-edit.ts',
  'core/elements/element-hit.ts',
  'core/elements/element-label.ts',
  'core/elements/project-slices.ts',
  'core/commands/handlers/element-commands.ts',
  'core/scene/element-labels.ts',
  'editor/plan/plan-hit-test.ts',
  'editor/plan/plan-click-target.ts',
  'editor/plan/hover-target.ts',
  'editor/plan/marquee.ts',
  'editor/plan/marquee-selection.ts',
  'editor/plan/move-drag.ts',
  'editor/plan/hidden-plan-nodes.ts',
  'editor/commands/editor-commands.ts',
  'editor/plan/draw-plan-primitive-emphasis.ts',
  'editor/plan/overlay-entities.ts',
  'editor/plan/move-ghost.ts',
  'bridge/selection/selection-store.ts',
  'editor/shell/inspector.tsx',
  'editor/elements/element-editor.ts',
  'editor/elements/selected-element.ts',
  'editor/elements/element-editors-context.ts',
  'editor/elements/use-element-labels.ts',
  'editor/elements/use-selected-element.ts',
]

const CORE_INDEX = 'core/index.ts'
const KIND_MODULE_PATTERN = /^(.*)-kind\.ts$/
// The vocabulary every kind is written in, not a kind: shared code may import it.
const KIND_VOCABULARY = 'core/elements/element-kind.ts'
const KIND_NAME_PATTERN = /\b(\w+Kind|BUILTIN_ELEMENT_KINDS)\b/g
const KIND_VOCABULARY_NAMES: ReadonlySet<string> = new Set([
  'ElementKind',
  'ElementKindRegistry',
  'createElementKindRegistry',
])
const KIND_IDS = [
  'wall',
  'room',
  'opening',
  'dimension',
  'stair',
  'furniture',
  'underlay',
  'chimney',
  'roof',
  'porch',
]
const KIND_ID_TEXT_PATTERN = new RegExp(`(['"\`])(${KIND_IDS.join('|')})\\1`)
const NODE_PREFIX_PATTERN = /\b\w+_NODE_PREFIX\b/
const KIND_ID_CONSTANT_PATTERN = /\b\w+_KIND_ID\b/
const LAYERS_OF_SHARED_FILES = ['editor', 'bridge']

function kindFiles(): ReadonlySet<string> {
  const files = [...sources.keys()]
    .filter((path) => KIND_MODULE_PATTERN.test(path) && path !== KIND_VOCABULARY)
    .flatMap((path) => [path, `${path.replace(KIND_MODULE_PATTERN, '$1')}-plan-primitives.ts`])
  return new Set(files.filter((path) => sources.has(path)))
}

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

describe('the shared selection and hit-test files', () => {
  const forbidden = kindFiles()

  it('finds the kind files to keep out and the files to check', () => {
    expect([...forbidden]).toEqual(
      expect.arrayContaining(['core/scene/roof-kind.ts', 'core/scene/chimney-kind.ts']),
    )
    expect(SHARED_FILES.filter((path) => !sources.has(path))).toEqual([])
  })

  it.each(SHARED_FILES)('%s imports no kind file', (path) => {
    const imported = anyModuleSpecifiers(path, sources.get(path) ?? '')
      .map((specifier) => resolveSpecifier(path, specifier, sources))
      .filter((target): target is string => target !== undefined && forbidden.has(target))

    expect(imported).toEqual([])
  })

  it.each(LAYERS_OF_SHARED_FILES)(
    '%s shared files import no kind value through the core index',
    (layer) => {
      const importers = filesImportingNames(sources, {
        layer,
        names: kindNamesExportedByCore(),
        exempt: [...sources.keys()].filter((path) => !SHARED_FILES.includes(path)),
      })

      expect(importers).toEqual([])
    },
  )

  it.each(SHARED_FILES)('%s holds no kind id and no node prefix', (path) => {
    const text = sources.get(path) ?? ''

    expect(text.match(KIND_ID_TEXT_PATTERN)).toBeNull()
    expect(text.match(NODE_PREFIX_PATTERN)).toBeNull()
    expect(text.match(KIND_ID_CONSTANT_PATTERN)).toBeNull()
  })
})
