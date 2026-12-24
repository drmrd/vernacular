import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setSiteGradeElevation } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { mountShell } from '../shell/shell-tool-test-support'
import type { ViewMode } from '../viewport/view-mode'

afterEach(cleanup)

const SENTENCE = 'Angle 90 degrees'

/** The shell with a sentence standing under Select, as a tool leaves it after an edit. */
function mountWithASentence(viewMode: ViewMode) {
  const shell = mountShell({ viewMode })
  act(() => shell.feedback().show({ announcement: SENTENCE }))
  expect(shell.feedback().feedback.announcement).toBe(SENTENCE)
  return shell
}

describe('a tool sentence under Select', () => {
  it.each<[ViewMode, ViewMode]>([
    ['plan', 'preview'],
    ['split', 'preview'],
    ['preview', 'plan'],
    ['preview', 'split'],
  ])('ends when the view changes from %s to %s', (from, to) => {
    const shell = mountWithASentence(from)

    shell.setViewMode(to)

    expect(shell.feedback().feedback.announcement).toBeUndefined()
  })

  it('stands while the 3D-only view stays', () => {
    const shell = mountWithASentence('preview')

    act(() => shell.feedback().moveGhost(undefined))

    expect(shell.feedback().feedback.announcement).toBe(SENTENCE)
  })

  it('ends when the selection changes', () => {
    const shell = mountWithASentence('plan')

    act(() => shell.selection.select(elementRefOf('chimney:stack')))

    expect(shell.feedback().feedback.announcement).toBeUndefined()
  })

  it('ends when the project changes', () => {
    const shell = mountWithASentence('plan')

    act(() => shell.session.dispatch(setSiteGradeElevation(-1200)))

    expect(shell.feedback().feedback.announcement).toBeUndefined()
  })
})
