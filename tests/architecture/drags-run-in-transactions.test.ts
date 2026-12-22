// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const sources = readLayerSources(repositoryRoot)

const SESSION_WRITE = /\bsession\.(dispatch|transact)\s*\(/
const NOT_PRODUCTION_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)__tests__\//

// A drag sends the commands of the whole drag so far through a drag transaction, so every view
// shows it before the release and the release is one undo step. A file that writes to the session
// by itself either sends one command for a click, a key press, or a pick from a panel, which is
// listed here, or is a drag that sends each step around a transaction, which is a defect.
const WRITES_ONE_COMMAND_PER_ACTION: readonly string[] = [
  'editor/plan/authoring-tool-handlers.ts',
  'editor/plan/dispatch-wall-vertex.ts',
  'editor/plan/selection-key-actions.ts',
  'editor/plan/selection-turn-key.ts',
  'editor/plan/underlay-menu-panel.tsx',
  'editor/plan/use-dimension-tool.ts',
  'editor/plan/use-furniture-placement.ts',
  'editor/plan/use-load-underlay-image.ts',
  'editor/plan/use-opening-placement.ts',
  'editor/plan/use-stair-placement.ts',
  'editor/plan/use-underlay.ts',
]

function planFilesWritingToTheSession(): string[] {
  return [...sources]
    .filter(([path]) => path.startsWith('editor/plan/') && !NOT_PRODUCTION_PATTERN.test(path))
    .filter(([, text]) => SESSION_WRITE.test(text))
    .map(([path]) => path)
    .sort()
}

describe('which files under editor/plan write to the session by themselves', () => {
  it('are the listed ones that write one command per action, so no drag sends its steps around a transaction', () => {
    expect(planFilesWritingToTheSession()).toEqual([...WRITES_ONE_COMMAND_PER_ACTION].sort())
  })

  it.each(WRITES_ONE_COMMAND_PER_ACTION)('still needs its place in the list: %s writes', (path) => {
    expect(SESSION_WRITE.test(sources.get(path) ?? '')).toBe(true)
  })
})
