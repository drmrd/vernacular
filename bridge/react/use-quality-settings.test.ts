import { renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { qualitySettingsFor } from '../../core'
import { createSettingsService } from '../../session'
import { QUALITY_SETTING } from './quality-setting'
import { SettingsProvider } from './settings-context'
import { canvasPixelRatioFor, useQualitySettings } from './use-quality-settings'

const probe = vi.hoisted(() => ({ backend: 'webgl2' as 'webgl2' | 'webgpu' | 'unsupported' }))

// The backend probe reads the browser, so each case states the runtime it means.
vi.mock('../../engine', () => ({
  detectRenderBackend: () => probe.backend,
}))

beforeEach(() => {
  probe.backend = 'webgl2'
})

function settingsFor(
  backend: 'webgl2' | 'webgpu' | 'unsupported',
  pin: 'automatic' | 'full' | 'plain',
): ReturnType<typeof useQualitySettings> {
  probe.backend = backend
  const service = createSettingsService()
  service.set(QUALITY_SETTING, pin)
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(SettingsProvider, { service, children })
  return renderHook(() => useQualitySettings(), { wrapper }).result.current
}

describe('useQualitySettings', () => {
  it('renders at the plain level on WebGL 2 when the setting is automatic', () => {
    expect(settingsFor('webgl2', 'automatic')).toEqual(qualitySettingsFor('plain'))
  })

  it('renders at the full level on WebGPU when the setting is automatic', () => {
    expect(settingsFor('webgpu', 'automatic')).toEqual(qualitySettingsFor('full'))
  })

  it('renders an unsupported runtime like WebGL 2 when the setting is automatic', () => {
    expect(settingsFor('unsupported', 'automatic')).toEqual(qualitySettingsFor('plain'))
  })

  it('lets a full pin win on WebGL 2', () => {
    expect(settingsFor('webgl2', 'full')).toEqual(qualitySettingsFor('full'))
  })

  it('lets a plain pin win on WebGPU', () => {
    expect(settingsFor('webgpu', 'plain')).toEqual(qualitySettingsFor('plain'))
  })
})

describe('canvasPixelRatioFor', () => {
  it('caps the canvas pixel ratio at the plain level', () => {
    expect(canvasPixelRatioFor(qualitySettingsFor('plain'))).toEqual([1, 1])
  })

  it('leaves the canvas at the device pixel ratio at the full level', () => {
    expect(canvasPixelRatioFor(qualitySettingsFor('full'))).toBeUndefined()
  })
})
