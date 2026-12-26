import { afterEach, describe, expect, it, vi } from 'vitest'
import { UPPER_WALL_AND_DOOR, buildEditorOfTwoStories } from './clipboard-test-support'
import { pressOn, restoreSystemClipboard } from './selection-keyboard-test-support'

afterEach(restoreSystemClipboard)

describe('pasting a wall of the upper floor twice on the ground floor', () => {
  it('puts the second copy beside the first and leaves the upper floor as it is', async () => {
    const editor = buildEditorOfTwoStories(...UPPER_WALL_AND_DOOR)
    const floors = () => editor.session.getProject().floors
    const [ground, upper] = floors()
    const copied = upper!.walls[0]!.start
    const { clipboard } = pressOn(editor, 'c')

    for (const count of [1, 2]) {
      pressOn(editor, 'v', { clipboard })
      await vi.waitFor(() => expect(floors()[0]!.openings).toHaveLength(count))
    }

    const pasted = floors()[0]!.walls.slice(ground!.walls.length)
    expect(pasted.map(({ start }) => start)).toEqual([
      { x: copied.x + 300, y: copied.y + 300 },
      { x: copied.x + 600, y: copied.y + 600 },
    ])
    expect(floors()[1]).toEqual(upper)
  })
})
