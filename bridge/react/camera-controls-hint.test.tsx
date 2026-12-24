import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { cameraControlsHint, CameraControlsHint } from './camera-controls-hint'
import type { NavMode } from './scene-nav-toolbar'

describe('cameraControlsHint', () => {
  it('describes orbit mode as drag to orbit, right-drag to pan, scroll to zoom, and click to select', () => {
    const mode: NavMode = 'orbit'
    expect(cameraControlsHint(mode)).toEqual([
      'Drag to orbit',
      'Right-drag to pan',
      'Scroll to zoom',
      'Click to select',
    ])
  })

  it('describes walk mode as drag to look, W A S D to move, E to open or close, and R to shut every opening', () => {
    const mode: NavMode = 'walk'
    expect(cameraControlsHint(mode)).toEqual([
      'Drag to look',
      'W A S D to move',
      'E to open or close',
      'R to shut every opening',
    ])
  })

  it('asks for a click to aim in walk mode while a placement waits for the pointer, keeping the keys', () => {
    expect(cameraControlsHint('capturing')).toEqual([
      'Click to aim',
      'W A S D to move',
      'E to open or close',
      'R to shut every opening',
    ])
  })
})

describe('CameraControlsHint', () => {
  afterEach(cleanup)

  it('shows the orbit lines inside an accessible Camera controls group', () => {
    render(<CameraControlsHint mode="orbit" />)

    expect(screen.getByRole('group', { name: /camera controls/i })).toBeInTheDocument()
    expect(screen.getByText('Drag to orbit')).toBeInTheDocument()
    expect(screen.getByText('Right-drag to pan')).toBeInTheDocument()
    expect(screen.getByText('Scroll to zoom')).toBeInTheDocument()
  })

  it('shows the walk lines and omits the orbit-only line in walk mode', () => {
    render(<CameraControlsHint mode="walk" />)

    expect(screen.getByText('Drag to look')).toBeInTheDocument()
    expect(screen.getByText('W A S D to move')).toBeInTheDocument()
    expect(screen.getByText('E to open or close')).toBeInTheDocument()
    expect(screen.getByText('R to shut every opening')).toBeInTheDocument()
    expect(screen.queryByText('Drag to orbit')).toBeNull()
    expect(screen.queryByText('Click to select')).toBeNull()
  })

  it('mentions clicking to select an object within the Camera controls group', () => {
    render(<CameraControlsHint mode="orbit" />)

    const group = screen.getByRole('group', { name: /camera controls/i })
    expect(group).toBeInTheDocument()
    expect(screen.getByText('Click to select')).toBeInTheDocument()
  })
})
