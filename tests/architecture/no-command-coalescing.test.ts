// @vitest-environment node
// The sources are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const sources = readLayerSources(repositoryRoot)

const MERGE_VOCABULARY = /\b(coalesceWith|LegacyCoalescing|asNewStep|coalesceMatchingParams)\b/
const TEST_FILE_PATTERN = /\.(test|spec)\.tsx?$/

// A command is plain data. A drag is one undo step because it runs in a transaction, and a
// committed field edit is one command. No source holds the member that merged a command into the one before it,
// the type that carried it, or the helpers that built or stripped it. A test may name the member
// to show that the dispatcher ignores it.
function sourcesNamingTheMerge(): string[] {
  return [...sources]
    .filter(([path, text]) => !TEST_FILE_PATTERN.test(path) && MERGE_VOCABULARY.test(text))
    .map(([path]) => path)
    .sort()
}

describe('the sources of every layer', () => {
  it('name no merge of a command into the one before it, outside the tests', () => {
    expect(sourcesNamingTheMerge()).toEqual([])
  })

  it('hold no helper that builds the matching test of a merge', () => {
    const helpers = [...sources.keys()].filter((path) => /coalesce-matching-params/.test(path))

    expect(helpers).toEqual([])
  })
})
