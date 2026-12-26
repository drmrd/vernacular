import { afterEach, describe, expect, it } from 'vitest'
import { isTextEntry, isToggleInput, takesLetters } from './text-entry'

function mount(html: string): Element {
  document.body.innerHTML = html
  return document.body.firstElementChild as Element
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('takesLetters', () => {
  it.each([
    '<input />',
    '<input type="text" />',
    '<input type="number" />',
    '<input type="search" />',
    '<textarea></textarea>',
    '<select><option>a</option></select>',
    '<div contenteditable="true">note</div>',
  ])('claims the letters typed into %s', (html) => {
    expect(takesLetters(mount(html))).toBe(true)
  })

  it.each([
    '<input type="radio" />',
    '<input type="checkbox" />',
    '<input type="range" />',
    '<button type="button">Top down</button>',
    '<canvas></canvas>',
    '<div>plain</div>',
  ])('leaves the letters pressed on %s to the walk', (html) => {
    expect(takesLetters(mount(html))).toBe(false)
  })

  it('claims nothing when no element has the focus', () => {
    expect(takesLetters(null)).toBe(false)
  })
})

describe('the editor guards beside it', () => {
  it('still count a slider, a radio, and a checkbox as fields that own their keys', () => {
    for (const type of ['range', 'radio', 'checkbox']) {
      expect(isTextEntry(mount(`<input type="${type}" />`))).toBe(true)
    }
  })

  it('name only a radio and a checkbox as toggles', () => {
    expect(isToggleInput(mount('<input type="radio" />'))).toBe(true)
    expect(isToggleInput(mount('<input type="checkbox" />'))).toBe(true)
    expect(isToggleInput(mount('<input type="range" />'))).toBe(false)
    expect(isToggleInput(null)).toBe(false)
  })
})
