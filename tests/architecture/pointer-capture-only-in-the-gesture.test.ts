// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const sources = readLayerSources(repositoryRoot)

const CAPTURE_CALL = /\bsetPointerCapture\s*\(/
const NOT_PRODUCTION_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)__tests__\//

// The one place a plan press takes the pointer, and the viewport pan, which holds the pointer for
// its own pan and pinch rather than for a tool.
const CAPTURING_FILES: readonly string[] = [
  'editor/plan/use-plan-gesture.ts',
  'editor/plan/use-viewport-controls.ts',
]

function productionFilesCapturing(): string[] {
  return [...sources]
    .filter(([path]) => path.startsWith('editor/') && !NOT_PRODUCTION_PATTERN.test(path))
    .filter(([, text]) => CAPTURE_CALL.test(text))
    .map(([path]) => path)
    .sort()
}

describe('which editor files take the pointer capture', () => {
  it('is the gesture hook and the viewport pan, and nothing else', () => {
    expect(productionFilesCapturing()).toEqual([...CAPTURING_FILES].sort())
  })

  it.each(CAPTURING_FILES)('%s exists and calls setPointerCapture', (path) => {
    expect(CAPTURE_CALL.test(sources.get(path) ?? '')).toBe(true)
  })
})
