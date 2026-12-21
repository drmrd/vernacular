// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { BUILTIN_TOOLS } from '../../editor/tools/builtin-tools'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const sources = readLayerSources(repositoryRoot)

// The files that read the tool registry: each takes its answer from the entry, so
// a new tool needs no edit here.
const READER_FILES: readonly string[] = [
  'editor/tools/tool-label.ts',
  'editor/plan/plan-cursor.ts',
  'editor/tools/tools-panel.tsx',
  'editor/shell/tool-rail.tsx',
]

const BUILTIN_TOOL_IDS = BUILTIN_TOOLS.tools.map((entry) => entry.id)
const THIRTEEN_BUILTIN_TOOLS = 13

function quotedLiteralPattern(id: string): RegExp {
  return new RegExp(`(['"\`])${id}\\1`)
}

describe('the readers of the tool registry', () => {
  it('finds the thirteen built-in tool ids and the four reader files', () => {
    expect(BUILTIN_TOOL_IDS).toHaveLength(THIRTEEN_BUILTIN_TOOLS)
    expect(READER_FILES.filter((path) => !sources.has(path))).toEqual([])
  })

  it.each(READER_FILES)('%s names no built-in tool id as a quoted literal', (path) => {
    const named = BUILTIN_TOOL_IDS.filter((id) =>
      quotedLiteralPattern(id).test(sources.get(path) ?? ''),
    )

    expect(named).toEqual([])
  })
})
