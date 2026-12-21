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

// The porch handles still hold the pointer themselves until they move onto the tool machines, which
// own their captures through the primitive. Remove this entry in that change; the test below fails
// the moment the file stops calling, so the exception cannot outlive it.
const UNTIL_HANDLES_MOVE_TO_MACHINES: readonly string[] = ['editor/plan/use-element-handles.ts']

function productionFilesCapturing(): string[] {
  return [...sources]
    .filter(([path]) => path.startsWith('editor/') && !NOT_PRODUCTION_PATTERN.test(path))
    .filter(([, text]) => CAPTURE_CALL.test(text))
    .map(([path]) => path)
    .sort()
}

describe('which editor files take the pointer capture', () => {
  it('is the gesture hook, the viewport pan, and nothing else but the listed exception', () => {
    expect(productionFilesCapturing()).toEqual(
      [...CAPTURING_FILES, ...UNTIL_HANDLES_MOVE_TO_MACHINES].sort(),
    )
  })

  it.each(CAPTURING_FILES)('%s exists and calls setPointerCapture', (path) => {
    expect(CAPTURE_CALL.test(sources.get(path) ?? '')).toBe(true)
  })

  it.each(UNTIL_HANDLES_MOVE_TO_MACHINES)(
    'still needs its exception: %s calls setPointerCapture',
    (path) => {
      expect(CAPTURE_CALL.test(sources.get(path) ?? '')).toBe(true)
    },
  )
})
