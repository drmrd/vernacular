import { describe, it, expect } from 'vitest'
import { BUILTIN_TOOLS } from '../tools/builtin-tools'
import type { ToolEntry } from '../tools/tool-entry'
import { planCursor } from './plan-cursor'

const entry = (id: string) => BUILTIN_TOOLS.tool(id)

describe('planCursor', () => {
  it('shows the closed hand while panning with the Select tool', () => {
    expect(planCursor(entry('select'), true)).toBe('grabbing')
  })

  it('shows the closed hand while panning regardless of the active tool', () => {
    expect(planCursor(entry('draw-wall'), true)).toBe('grabbing')
  })

  it('shows the closed hand while panning with no active tool entry', () => {
    expect(planCursor(undefined, true)).toBe('grabbing')
  })

  it('advertises drag-to-pan with the open hand for the Select tool when idle', () => {
    expect(planCursor(entry('select'), false)).toBe('grab')
  })

  it('shows a crosshair for the wall tool when idle', () => {
    expect(planCursor(entry('draw-wall'), false)).toBe('crosshair')
  })

  it('shows a crosshair for the opening-placement tool when idle', () => {
    expect(planCursor(entry('place-opening'), false)).toBe('crosshair')
  })

  it('shows a crosshair for the stair-placement tool when idle', () => {
    expect(planCursor(entry('place-stair'), false)).toBe('crosshair')
  })

  it('shows a crosshair for the dimension tool when idle', () => {
    expect(planCursor(entry('dimension'), false)).toBe('crosshair')
  })

  it('shows a crosshair for the calibration tool when idle', () => {
    expect(planCursor(entry('calibrate'), false)).toBe('crosshair')
  })

  it('shows the default cursor for the furniture tool when idle', () => {
    expect(planCursor(entry('place-furniture'), false)).toBe('default')
  })

  it('shows the default cursor when no tool entry is active', () => {
    expect(planCursor(undefined, false)).toBe('default')
  })

  it('uses the cursor of any registered entry', () => {
    const stamp: ToolEntry = { id: 'test-stamp', label: 'Stamp', cursor: 'crosshair' }

    expect(planCursor(stamp, false)).toBe('crosshair')
  })
})
