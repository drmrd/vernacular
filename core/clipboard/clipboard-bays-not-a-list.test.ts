import { describe, expect, it } from 'vitest'
import { deserializeClipboard } from './clipboard'

function textWithBays(bays: unknown): string {
  return JSON.stringify({
    kind: 'vernacular/clipboard',
    version: 1,
    snapshot: { walls: [], openings: [], dimensions: [], bays },
  })
}

describe('a clipboard payload whose bays are not a list', () => {
  it.each([
    ['a string', 'bay-1'],
    ['an object', { id: 'bay-1' }],
    ['a number', 7],
  ])('is read as invalid when they are %s', (_name, bays) => {
    expect(deserializeClipboard(textWithBays(bays))).toBeUndefined()
  })
})
