import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { MemoryInfoRenderer } from './renderer-memory-attributes'
import { useHarnessRevisitRun, type HarnessRevisit } from './scene-harness-revisit'

const MEMORY_FIRST = 'data-harness-memory-first'
const MEMORY_AFTER = 'data-harness-memory-after'
const REVISIT: HarnessRevisit = { first: 'shell', other: 'furniture' }

function rendererWith(geometries: number, textures: number): MemoryInfoRenderer {
  return { info: { memory: { geometries, textures } } }
}

const FIRST_READ = rendererWith(12, 3)
const OTHER_READ = rendererWith(30, 5)
const AFTER_READ = rendererWith(13, 3)

function renderRevisitRun(revisit: HarnessRevisit | undefined) {
  return renderHook(() => useHarnessRevisitRun(REVISIT.first, revisit))
}

describe('useHarnessRevisitRun', () => {
  it('shows the first fixture, then the other, then the first again', () => {
    const { result } = renderRevisitRun(REVISIT)
    const shown = [result.current.shownScene]

    act(() => void result.current.advance(FIRST_READ))
    shown.push(result.current.shownScene)
    act(() => void result.current.advance(OTHER_READ))
    shown.push(result.current.shownScene)

    expect(shown).toEqual(['shell', 'furniture', 'shell'])
  })

  it('ends the run only at the ready frame of the return to the first fixture', () => {
    const { result } = renderRevisitRun(REVISIT)
    const ended: boolean[] = []

    for (const renderer of [FIRST_READ, OTHER_READ, AFTER_READ]) {
      act(() => void ended.push(result.current.advance(renderer)))
    }

    expect(ended).toEqual([false, false, true])
  })

  it('records the memory counters of the first and the last ready frame', () => {
    const { result } = renderRevisitRun(REVISIT)

    act(() => void result.current.advance(FIRST_READ))
    const afterFirst = result.current.memoryProps
    act(() => void result.current.advance(OTHER_READ))
    const afterOther = result.current.memoryProps
    act(() => void result.current.advance(AFTER_READ))

    expect(afterFirst).toEqual({ [MEMORY_FIRST]: '12/3' })
    expect(afterOther).toEqual({ [MEMORY_FIRST]: '12/3' })
    expect(result.current.memoryProps).toEqual({
      [MEMORY_FIRST]: '12/3',
      [MEMORY_AFTER]: '13/3',
    })
  })

  it('ends at the first ready frame without a revisit, recording no counters', () => {
    const { result } = renderRevisitRun(undefined)
    let ended = false

    act(() => {
      ended = result.current.advance(FIRST_READ)
    })

    expect(ended).toBe(true)
    expect(result.current.shownScene).toBe('shell')
    expect(result.current.memoryProps).toEqual({})
  })
})
