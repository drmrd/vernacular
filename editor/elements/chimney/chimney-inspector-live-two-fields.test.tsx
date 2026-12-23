import { fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { installFakeClock } from '../../plan/live-field-test-support'
import { pause, textField } from '../live-inspector-test-support'
import { renderStack, stack } from './chimney-inspector-test-support'

installFakeClock()

/** Changes the text with no focus or blur event, as touch input can. */
function typeWithoutBlur(label: string, text: string): void {
  fireEvent.change(textField(label), { target: { value: text } })
}

describe('two fields of the chimney inspector with no blur between them', () => {
  it('keep the width typed first and record the width and the depth as two undo steps', () => {
    const { session } = renderStack()
    const shown = () => session.getProject().chimneys?.[0]
    const committed = () => session.getCommittedProject().chimneys?.[0]
    typeWithoutBlur('Width', '1.2')
    pause()
    expect(shown()).toStrictEqual({ ...stack(), width: 1200 })

    typeWithoutBlur('Depth', '0.9')
    pause()
    expect(shown()).toStrictEqual({ ...stack(), width: 1200, depth: 900 })
    fireEvent.keyDown(textField('Depth'), { key: 'Enter' })

    expect(committed()).toStrictEqual({ ...stack(), width: 1200, depth: 900 })
    session.undo()
    expect(committed()).toStrictEqual({ ...stack(), width: 1200 })
    session.undo()
    expect(committed()).toStrictEqual(stack())
    expect(session.canUndo()).toBe(false)
  })
})
