import { describe, expect, it } from 'vitest'
import { layerTotals } from './layer-totals.mjs'

const ROOT = '/repo'

const POLICY = {
  floors: {},
  testHelperPatterns: ['**/*-test-support.{ts,tsx}', '**/testing/**'],
  exclusions: [
    {
      file: 'src/main.tsx',
      kind: 'build-entry',
      reason: 'The page entry; index.html loads it and only the end-to-end suite runs it.',
    },
    {
      file: 'editor/plan/use-opening-editing.ts',
      kind: 'awaiting-tests',
      reason: 'Drag handling that has no unit tests yet.',
      issue: 1234,
    },
  ],
}

function counts(covered, total) {
  return { covered, total, skipped: 0, pct: total === 0 ? 100 : (covered / total) * 100 }
}

function fileEntry(covered, total) {
  return {
    lines: counts(covered, total),
    statements: counts(covered, total),
    functions: counts(covered, total),
    branches: counts(covered, total),
  }
}

function summaryOf(files) {
  return { total: fileEntry(999, 999), ...files }
}

describe('layerTotals', () => {
  it('sums covered and total counts per metric across the files of a layer', () => {
    const summary = summaryOf({
      '/repo/core/a.ts': {
        lines: counts(8, 10),
        statements: counts(9, 12),
        functions: counts(1, 2),
        branches: counts(3, 6),
      },
      '/repo/core/b.ts': {
        lines: counts(2, 5),
        statements: counts(4, 5),
        functions: counts(2, 2),
        branches: counts(0, 2),
      },
    })

    const totals = layerTotals(summary, ROOT, POLICY)

    expect(totals.core).toEqual({
      lines: { covered: 10, total: 15 },
      statements: { covered: 13, total: 17 },
      functions: { covered: 3, total: 4 },
      branches: { covered: 3, total: 8 },
    })
  })

  it('keeps the totals of different layers apart', () => {
    const summary = summaryOf({
      '/repo/core/a.ts': fileEntry(8, 10),
      '/repo/storage/b.ts': fileEntry(1, 4),
      '/repo/app/c.tsx': fileEntry(3, 3),
    })

    const totals = layerTotals(summary, ROOT, POLICY)

    expect(Object.keys(totals).sort()).toEqual(['app', 'core', 'storage'])
    expect(totals.core.lines).toEqual({ covered: 8, total: 10 })
    expect(totals.storage.lines).toEqual({ covered: 1, total: 4 })
    expect(totals.app.lines).toEqual({ covered: 3, total: 3 })
  })

  it('does not count the summary total entry as a file', () => {
    const totals = layerTotals(summaryOf({ '/repo/core/a.ts': fileEntry(1, 2) }), ROOT, POLICY)

    expect(totals.core.lines).toEqual({ covered: 1, total: 2 })
  })

  it('ignores files outside the seven layers', () => {
    const summary = summaryOf({
      '/repo/core/a.ts': fileEntry(1, 2),
      '/repo/src/other.ts': fileEntry(5, 5),
      '/repo/scripts/pack/tool.mjs': fileEntry(5, 5),
      '/repo/tests/storage/conformance/suite.ts': fileEntry(5, 5),
      '/elsewhere/core/a.ts': fileEntry(5, 5),
    })

    const totals = layerTotals(summary, ROOT, POLICY)

    expect(Object.keys(totals)).toEqual(['core'])
    expect(totals.core.lines).toEqual({ covered: 1, total: 2 })
  })

  it('drops files that match a test helper pattern', () => {
    const summary = summaryOf({
      '/repo/editor/plan/plan-view.tsx': fileEntry(4, 4),
      '/repo/editor/plan/plan-test-support.tsx': fileEntry(0, 40),
      '/repo/session/testing/make-session.ts': fileEntry(0, 30),
    })

    const totals = layerTotals(summary, ROOT, POLICY)

    expect(totals.editor.lines).toEqual({ covered: 4, total: 4 })
    expect(totals.session).toBeUndefined()
  })

  it('drops files that the policy lists as exclusions', () => {
    const summary = summaryOf({
      '/repo/editor/plan/plan-view.tsx': fileEntry(4, 4),
      '/repo/editor/plan/use-opening-editing.ts': fileEntry(0, 33),
    })

    const totals = layerTotals(summary, ROOT, POLICY)

    expect(totals.editor.lines).toEqual({ covered: 4, total: 4 })
  })

  it('leaves out a layer whose files were all dropped', () => {
    const summary = summaryOf({
      '/repo/core/a.ts': fileEntry(1, 2),
      '/repo/engine/testing/scene-kit.ts': fileEntry(0, 9),
    })

    const totals = layerTotals(summary, ROOT, POLICY)

    expect(Object.keys(totals)).toEqual(['core'])
  })

  it('returns no layers for an empty summary', () => {
    expect(layerTotals(summaryOf({}), ROOT, POLICY)).toEqual({})
  })
})
