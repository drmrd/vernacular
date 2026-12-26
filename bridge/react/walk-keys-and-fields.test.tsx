import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WalkState } from '../../core'
import { openPartsWith } from '../open-parts-test-support'
import { drawFrame, frameSubscribers, threeState } from './fiber-frame-test-support'
import { twoFloorEnvironment } from './use-opening-motion-floors-test-support'
import { WalkCameraControls } from './walk-camera-controls'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

// A meter in front of the door of the active floor, looking straight at it.
const FACING_THE_DOOR: WalkState = { position: { x: 2000, y: 1700, z: 1000 }, yaw: 0, pitch: 0 }
const FRAME_S = 0.05

const FIELDS = [
  ['a text field', '<input type="text" />'],
  ['a text area', '<textarea></textarea>'],
  ['a list', '<select><option>Kitchen</option></select>'],
  ['an editable region', '<div contenteditable="true" tabindex="0">note</div>'],
] as const

const CONTROLS_WITHOUT_LETTERS = [
  ['a checkbox', '<input type="checkbox" />'],
  ['a radio button', '<input type="radio" />'],
  ['a range slider', '<input type="range" />'],
  ['a button', '<button type="button">Top down</button>'],
] as const

const SHORTCUTS = [
  ['Command+S', { code: 'KeyS', key: 's', metaKey: true }],
  ['Control+R', { code: 'KeyR', key: 'r', ctrlKey: true }],
  ['Alt+D', { code: 'KeyD', key: 'd', altKey: true }],
  ['Control+E', { code: 'KeyE', key: 'e', ctrlKey: true }],
] as const

const MODIFIERS = [
  ['Command', { code: 'MetaLeft', key: 'Meta', metaKey: true }],
  ['Control', { code: 'ControlLeft', key: 'Control', ctrlKey: true }],
  ['Alt', { code: 'AltLeft', key: 'Alt', altKey: true }],
] as const

const onOpenDoors = vi.fn()

beforeEach(() => {
  onOpenDoors.mockClear()
  threeState.camera.position.set.mockClear()
  const env = twoFloorEnvironment('floor')
  render(
    <WalkCameraControls
      enabled
      aimGuide={false}
      root={env.buildRoot()}
      savedWalkPose={FACING_THE_DOOR}
      storedOpenDoorIds={openPartsWith({})}
      onUserControl={vi.fn()}
      onWalkPose={vi.fn()}
      onOpenDoors={onOpenDoors}
    />,
    { wrapper: env.wrapper },
  )
})

afterEach(() => {
  cleanup()
  frameSubscribers.clear()
  document.body.innerHTML = ''
})

function focusBesideTheView(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  const element = host.firstElementChild as HTMLElement
  element.focus()
  expect(document.activeElement).toBe(element)
  return element
}

/** Sends a key from the focused element; returns whether its default action was prevented. */
function send(type: 'keydown' | 'keyup', init: KeyboardEventInit): boolean {
  const event = new KeyboardEvent(type, { ...init, bubbles: true, cancelable: true })
  act(() => {
    const focused = document.activeElement ?? document.body
    focused.dispatchEvent(event)
  })
  return event.defaultPrevented
}

function walkerPosition(): { x: number; z: number } {
  const call = threeState.camera.position.set.mock.lastCall as [number, number, number] | undefined
  const { x, z } = FACING_THE_DOOR.position
  return call === undefined ? { x, z } : { x: call[0], z: call[2] }
}

function distanceOverNextFrames(): number {
  const from = walkerPosition()
  drawFrame(FRAME_S)
  drawFrame(FRAME_S)
  const to = walkerPosition()
  return Math.hypot(to.x - from.x, to.z - from.z)
}

/** Presses a key, lets two frames pass, and releases it. */
function tap(init: KeyboardEventInit): { moved: number; prevented: boolean } {
  const prevented = send('keydown', init)
  const moved = distanceOverNextFrames()
  send('keyup', init)
  return { moved, prevented }
}

describe('walk keys beside a field that takes letters', () => {
  it.each(FIELDS)('keep the walker still while W, A, S, D are typed in %s', (_name, html) => {
    const field = focusBesideTheView(html)

    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
      expect(tap({ code })).toEqual({ moved: 0, prevented: false })
    }

    act(() => field.blur())
    expect(tap({ code: 'KeyW' }).moved).toBeGreaterThan(0)
  })

  it.each(FIELDS)('leave every door alone while E and R are typed in %s', (_name, html) => {
    focusBesideTheView(html)

    const prevented = [tap({ code: 'KeyE' }).prevented, tap({ code: 'KeyR' }).prevented]

    expect(prevented).toEqual([false, false])
    expect(onOpenDoors).not.toHaveBeenCalled()
  })

  it.each(CONTROLS_WITHOUT_LETTERS)('walk on W while %s has the focus', (_name, html) => {
    focusBesideTheView(html)

    expect(tap({ code: 'KeyW' }).moved).toBeGreaterThan(0)
  })

  it('stop the walk when W is released in a field that took the focus', () => {
    send('keydown', { code: 'KeyW' })
    expect(distanceOverNextFrames()).toBeGreaterThan(0)

    focusBesideTheView('<input type="text" />')
    send('keyup', { code: 'KeyW' })

    expect(distanceOverNextFrames()).toBe(0)
  })
})

describe('walk keys with a modifier held', () => {
  it.each(SHORTCUTS)('do nothing on %s and leave it to the browser', (_name, shortcut) => {
    expect(tap(shortcut)).toEqual({ moved: 0, prevented: false })
    expect(onOpenDoors).not.toHaveBeenCalled()
  })

  it('walk on Shift+W', () => {
    expect(tap({ code: 'KeyW', key: 'W', shiftKey: true }).moved).toBeGreaterThan(0)
  })

  it.each(MODIFIERS)('stop a walk for good when %s goes down', (_name, modifier) => {
    send('keydown', { code: 'KeyW', key: 'w' })
    expect(distanceOverNextFrames()).toBeGreaterThan(0)

    // No release of W follows: browsers send none while Command is held.
    send('keydown', modifier)
    expect(distanceOverNextFrames()).toBe(0)

    send('keyup', { code: modifier.code, key: modifier.key })
    expect(distanceOverNextFrames()).toBe(0)
  })

  it.each(MODIFIERS)('stop a walk when %s goes down in a focused field', (_name, modifier) => {
    send('keydown', { code: 'KeyW', key: 'w' })
    expect(distanceOverNextFrames()).toBeGreaterThan(0)

    focusBesideTheView('<input type="text" />')
    send('keydown', modifier)
    expect(distanceOverNextFrames()).toBe(0)

    send('keyup', { code: modifier.code, key: modifier.key })
    expect(distanceOverNextFrames()).toBe(0)
  })

  it('stop a walk when the window loses the focus', () => {
    send('keydown', { code: 'KeyW' })
    expect(distanceOverNextFrames()).toBeGreaterThan(0)

    act(() => {
      window.dispatchEvent(new Event('blur'))
    })

    expect(distanceOverNextFrames()).toBe(0)
  })
})
