import type { PointerEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  composePointerHandlers,
  oneDragAtATime,
  type PointerSources,
} from './compose-pointer-handlers'
import type { ToolPointerHandlers } from '../tools/tool-entry'

// Every handler group is an inert stand-in: any method on it is a spy that
// reports "not handled", so a press or move falls through the whole chain.
function inertGroup(): unknown {
  return new Proxy({}, { get: () => vi.fn() })
}

function sourcesWith(overrides: Record<string, unknown>): PointerSources {
  const withDefaults = { activeTool: () => ({}), ...overrides }
  const groups = new Proxy(withDefaults, {
    get: (target, key) => (key in target ? Reflect.get(target, key) : inertGroup()),
  })
  return groups as unknown as PointerSources
}

function composedWith(handlers: ToolPointerHandlers, overrides: Record<string, unknown> = {}) {
  return composePointerHandlers(
    sourcesWith({
      activeTool: () => handlers,
      clearAuthoringAnnouncement: vi.fn(),
      ...overrides,
    }),
  )
}

const event = { button: 0, ctrlKey: false } as PointerEvent<HTMLCanvasElement>
const secondaryPress = { button: 2, ctrlKey: false } as PointerEvent<HTMLCanvasElement>

// A handler group that notes its name when a press reaches it, and claims nothing.
function pressNotingGroup(name: string, pressed: string[]): unknown {
  const note = (method: string | symbol) => () => {
    if (method === 'onPointerDown') pressed.push(name)
  }
  return new Proxy({}, { get: (_target, method) => note(method) })
}

function sourcesNotingPresses(pressed: string[], known: Record<string, unknown>): PointerSources {
  const groups = new Proxy(known, {
    get: (target, key) =>
      key in target ? Reflect.get(target, key) : pressNotingGroup(String(key), pressed),
  })
  return groups as unknown as PointerSources
}

describe('composePointerHandlers', () => {
  it('clears the keyboard authoring announcement on a pointer move', () => {
    const clear = vi.fn()
    composePointerHandlers(sourcesWith({ clearAuthoringAnnouncement: clear })).onPointerMove(event)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('clears the keyboard authoring announcement on a pointer down', () => {
    const clear = vi.fn()
    composePointerHandlers(sourcesWith({ clearAuthoringAnnouncement: clear })).onPointerDown(event)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('clears the keyboard authoring announcement on a press that reaches no tool', () => {
    const clear = vi.fn()
    composePointerHandlers(sourcesWith({ clearAuthoringAnnouncement: clear })).onPointerDown(
      secondaryPress,
    )
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('hands a press with the secondary button to the pan and to no tool or drag', () => {
    const pressed: string[] = []
    const onPanPointerDown = vi.fn()
    composePointerHandlers(
      sourcesNotingPresses(pressed, {
        controls: { onPanPointerDown },
        activeTool: () => pressNotingGroup('active tool', pressed),
        clearAuthoringAnnouncement: vi.fn(),
      }),
    ).onPointerDown(secondaryPress)

    expect(onPanPointerDown).toHaveBeenCalledWith(secondaryPress)
    expect(pressed).toEqual([])
  })

  it('forwards a pointer cancel to the underlay move so its drag ends', () => {
    const onPointerCancel = vi.fn()
    const interaction = { onPointerCancel: vi.fn() }

    composePointerHandlers(
      sourcesWith({ underlayMove: { onPointerCancel }, interaction }),
    ).onPointerCancel(event)

    expect(onPointerCancel).toHaveBeenCalledWith(event)
    expect(interaction.onPointerCancel).toHaveBeenCalled()
  })

  describe('with a registered active tool', () => {
    it('delivers a pointer down to the active tool', () => {
      const onPointerDown = vi.fn()
      composedWith({ onPointerDown }).onPointerDown(event)
      expect(onPointerDown).toHaveBeenCalledWith(event)
    })

    it('delivers a pointer move to the active tool', () => {
      const onPointerMove = vi.fn()
      composedWith({ onPointerMove }).onPointerMove(event)
      expect(onPointerMove).toHaveBeenCalledWith(event)
    })

    it('delivers a pointer up to the active tool', () => {
      const onPointerUp = vi.fn()
      composedWith({ onPointerUp }).onPointerUp(event)
      expect(onPointerUp).toHaveBeenCalledWith(event)
    })

    it('delivers a pointer cancel to the active tool', () => {
      const onPointerCancel = vi.fn()
      composedWith({ onPointerCancel }).onPointerCancel(event)
      expect(onPointerCancel).toHaveBeenCalledWith(event)
    })

    it('delivers a pointer leave to the active tool', () => {
      const onPointerLeave = vi.fn()
      composedWith({ onPointerLeave }).onPointerLeave()
      expect(onPointerLeave).toHaveBeenCalledTimes(1)
    })

    it('delivers a double click to the active tool', () => {
      const onDoubleClick = vi.fn()
      composedWith({ onDoubleClick }).onDoubleClick()
      expect(onDoubleClick).toHaveBeenCalledTimes(1)
    })

    it('keeps a press the pan claims from the active tool', () => {
      const onPointerDown = vi.fn()
      const controls = {
        onPanPointerDown: vi.fn(() => true),
        isPanHeld: () => false,
        onPanPointerCancel: vi.fn(),
        onPanLostPointerCapture: vi.fn(),
      }
      composedWith({ onPointerDown }, { controls }).onPointerDown(event)
      expect(onPointerDown).not.toHaveBeenCalled()
    })

    it('tolerates an active tool that has no handlers', () => {
      const composed = composedWith({})
      expect(() => {
        composed.onPointerDown(event)
        composed.onPointerMove(event)
        composed.onPointerUp(event)
        composed.onPointerCancel(event)
        composed.onPointerLeave()
        composed.onDoubleClick()
      }).not.toThrow()
    })
  })
})

describe('a registered active tool in the pointer chain', () => {
  it('runs the active tool after every built-in tool on a pointer down', () => {
    const calls: string[] = []
    const recorder = (name: string) => ({
      onPointerDown: () => {
        calls.push(name)
      },
    })
    composedWith(
      {
        onPointerDown: () => {
          calls.push('active')
        },
      },
      {
        calibration: recorder('calibration'),
        interaction: recorder('interaction'),
        dimensionTool: recorder('dimension'),
        openingPlacement: recorder('opening'),
        furniturePlacement: recorder('furniture'),
        stairPlacement: recorder('stair'),
        selection: recorder('selection'),
      },
    ).onPointerDown(event)
    expect(calls).toEqual([
      'calibration',
      'interaction',
      'dimension',
      'opening',
      'furniture',
      'stair',
      'selection',
      'active',
    ])
  })

  it('keeps a press the selection move claims from the active tool', () => {
    const onPointerDown = vi.fn()
    const selectionMove = { onPointerDown: vi.fn(() => true) }
    composedWith({ onPointerDown }, { selectionMove }).onPointerDown(event)
    expect(onPointerDown).not.toHaveBeenCalled()
  })

  it('keeps a press the underlay move claims from the active tool', () => {
    const onPointerDown = vi.fn()
    const underlayMove = { onPointerDown: vi.fn(() => true) }
    composedWith({ onPointerDown }, { underlayMove }).onPointerDown(event)
    expect(onPointerDown).not.toHaveBeenCalled()
  })

  it('keeps a release the underlay move claims from the active tool', () => {
    const onPointerUp = vi.fn()
    const underlayMove = { onPointerUp: vi.fn(() => true) }
    composedWith({ onPointerUp }, { underlayMove }).onPointerUp(event)
    expect(onPointerUp).not.toHaveBeenCalled()
  })
})

describe('the viewport pan in the pointer chain', () => {
  function panControls(held: boolean) {
    const pan = { held }
    return {
      onPanPointerDown: vi.fn(() => false),
      isPanHeld: () => pan.held,
      onPanPointerCancel: vi.fn(),
      onPanLostPointerCapture: vi.fn(),
      end: () => {
        pan.held = false
      },
    }
  }

  function pressUnderOneDragAtATime(controls: ReturnType<typeof panControls>) {
    const onPointerDown = vi.fn()
    const sources = sourcesWith({
      activeTool: () => ({ onPointerDown }),
      clearAuthoringAnnouncement: vi.fn(),
      controls,
    })
    oneDragAtATime(sources).onPointerDown(event)
    return onPointerDown
  }

  it('forwards a pointer cancel to the pan so that it ends', () => {
    const controls = panControls(true)
    composedWith({}, { controls }).onPointerCancel(event)
    expect(controls.onPanPointerCancel).toHaveBeenCalledWith(event)
  })

  it('forwards a lost pointer capture to the pan so that it ends', () => {
    const controls = panControls(true)
    composedWith({}, { controls }).onLostPointerCapture(event)
    expect(controls.onPanLostPointerCapture).toHaveBeenCalledWith(event)
  })

  it('refuses the press of another pointer while a pan runs', () => {
    expect(pressUnderOneDragAtATime(panControls(true))).not.toHaveBeenCalled()
  })

  it('cancels the pan on a press of its own pointer and then takes that press', () => {
    const controls = panControls(true)
    controls.onPanPointerCancel.mockImplementation(controls.end)

    const onPointerDown = pressUnderOneDragAtATime(controls)

    expect(controls.onPanPointerCancel).toHaveBeenCalledWith(event)
    expect(onPointerDown).toHaveBeenCalledWith(event)
  })
})
