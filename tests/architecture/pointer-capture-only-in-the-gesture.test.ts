// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const sources = readLayerSources(repositoryRoot)

const CAPTURE_CALL = /\bsetPointerCapture\s*\(/
const NOT_PRODUCTION_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)__tests__\//

// The one place a plan press takes the pointer, and two that hold it for no tool: the viewport pan, for
// its own pan and pinch, and the diagram of a wall face, which is outside the plan, for its handles.
const CAPTURING_FILES: readonly string[] = [
  'editor/plan/use-plan-gesture.ts',
  'editor/plan/use-pan-gesture.ts',
  'editor/plan/use-handle-drag.ts',
]

function productionFilesCapturing(): string[] {
  return [...sources]
    .filter(([path]) => path.startsWith('editor/') && !NOT_PRODUCTION_PATTERN.test(path))
    .filter(([, text]) => CAPTURE_CALL.test(text))
    .map(([path]) => path)
    .sort()
}

describe('which editor files take the pointer capture', () => {
  it('is the gesture hook, the viewport pan, and the handles of a face diagram, and nothing else', () => {
    expect(productionFilesCapturing()).toEqual([...CAPTURING_FILES].sort())
  })

  it.each(CAPTURING_FILES)('%s exists and calls setPointerCapture', (path) => {
    expect(CAPTURE_CALL.test(sources.get(path) ?? '')).toBe(true)
  })
})
