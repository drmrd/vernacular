import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { buildEditorWithSelectedWall, mountKeyboardOwners } from './selection-keyboard-test-support'
import { focusUnrelatedCheckbox } from './unrelated-checkbox-test-support'

afterEach(cleanup)

describe('Escape with the Select tool while a checkbox holds the focus', () => {
  it('clears the selection, as it does with the focus on the page', async () => {
    const editor = buildEditorWithSelectedWall()
    mountKeyboardOwners(editor)
    expect(editor.selection.getSelectedIds()).toHaveLength(1)
    focusUnrelatedCheckbox()

    await userEvent.keyboard('{Escape}')

    expect(editor.selection.getSelectedIds()).toHaveLength(0)
  })
})
