import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ViewStyle } from '../../core'
import { useLightingHold } from './use-lighting-hold'

interface LightingProps {
  style: ViewStyle
  backdrop: string | undefined
}

const DAYLIGHT: LightingProps = { style: 'daylight', backdrop: undefined }
const DRAFTING: LightingProps = { style: 'drafting', backdrop: '#ffffff' }

function renderHold(initial: LightingProps) {
  return renderHook((lighting: LightingProps) => useLightingHold(lighting), {
    initialProps: initial,
  })
}

describe('useLightingHold', () => {
  it('holds the scene and the frames until the lighting has reported', () => {
    const { result } = renderHold(DAYLIGHT)

    expect(result.current.sceneHeld).toBe(true)
    expect(result.current.framesHeld).toBe(true)
  })

  it('releases the scene and the frames when the lighting reports ready', () => {
    const { result } = renderHold(DAYLIGHT)

    act(() => result.current.onLightingReady())

    expect(result.current.sceneHeld).toBe(false)
    expect(result.current.framesHeld).toBe(false)
  })

  it('holds only the frames after a style switch, until the new lighting reports', () => {
    const { result, rerender } = renderHold(DRAFTING)
    act(() => result.current.onLightingReady())

    rerender(DAYLIGHT)

    expect(result.current.sceneHeld).toBe(false)
    expect(result.current.framesHeld).toBe(true)

    act(() => result.current.onLightingReady())

    expect(result.current.framesHeld).toBe(false)
  })

  it('ignores a report from a lighting that a style switch has replaced', () => {
    const { result, rerender } = renderHold(DRAFTING)
    const reportOfReplacedLighting = result.current.onLightingReady

    rerender(DAYLIGHT)
    act(() => reportOfReplacedLighting())

    expect(result.current.framesHeld).toBe(true)
  })

  it('keeps the report callback while the lighting is the same and changes it on a style switch', () => {
    const { result, rerender } = renderHold(DRAFTING)
    const first = result.current.onLightingReady

    rerender({ ...DRAFTING })
    expect(result.current.onLightingReady).toBe(first)

    rerender(DAYLIGHT)
    expect(result.current.onLightingReady).not.toBe(first)
  })

  it('holds the frames again for a new backdrop in drafting', () => {
    const { result, rerender } = renderHold(DRAFTING)
    act(() => result.current.onLightingReady())

    rerender({ style: 'drafting', backdrop: '#202020' })

    expect(result.current.framesHeld).toBe(true)
  })

  it('holds nothing for a new backdrop in daylight, which ignores the backdrop', () => {
    const { result, rerender } = renderHold({ style: 'daylight', backdrop: '#ffffff' })
    act(() => result.current.onLightingReady())
    const report = result.current.onLightingReady

    rerender({ style: 'daylight', backdrop: '#202020' })

    expect(result.current.framesHeld).toBe(false)
    expect(result.current.onLightingReady).toBe(report)
  })
})
