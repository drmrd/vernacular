import type { PointerEvent } from 'react'
import { describe, it, expect } from 'vitest'
import { PRIMARY_BUTTON, eventToWorld } from './plan-pointer'

/** A 400x300 CSS box at (100, 50) over an 800x600 pixel canvas: two canvas pixels per CSS pixel. */
function pointerAt(clientX: number, clientY: number): PointerEvent<HTMLCanvasElement> {
  const canvas = {
    width: 800,
    height: 600,
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 400, height: 300 }),
  }
  return { clientX, clientY, currentTarget: canvas } as unknown as PointerEvent<HTMLCanvasElement>
}

const viewport = { scale: 0.5, offset: { x: 100, y: 200 } }

describe('plan pointer mapping', () => {
  it('maps the canvas top-left corner to the world point under the panned origin', () => {
    expect(eventToWorld(pointerAt(100, 50), viewport)).toEqual({ x: -200, y: 400 })
  })

  it('maps an offset canvas position through the canvas pixel ratio, pan, and zoom', () => {
    expect(eventToWorld(pointerAt(200, 150), viewport)).toEqual({ x: 200, y: 0 })
  })

  it('treats button 0 as the primary button', () => {
    expect(PRIMARY_BUTTON).toBe(0)
  })
})
