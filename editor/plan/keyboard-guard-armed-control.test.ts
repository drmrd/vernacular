import { afterEach, describe, expect, it } from 'vitest'
import { keyBelongsElsewhere } from './keyboard-guard'

const mounted: HTMLElement[] = []

function mount(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  const element = host.firstElementChild as HTMLElement
  document.body.appendChild(host)
  mounted.push(host)
  return element
}

afterEach(() => {
  for (const host of mounted.splice(0)) {
    host.remove()
  }
})

function belongsElsewhere(target: HTMLElement, key: string): boolean {
  let answer = false
  target.addEventListener('keydown', (event) => {
    answer = keyBelongsElsewhere(event)
  })
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  return answer
}

describe('keyBelongsElsewhere on a button that marks itself as an armed tool control', () => {
  it.each(['Enter', ' '])('leaves %s to the tool while the button is pressed', (key) => {
    const control = mount(
      '<button type="button" data-armed-tool-control aria-pressed="true">Add steps</button>',
    )

    expect(belongsElsewhere(control, key)).toBe(false)
  })

  it.each(['Enter', ' '])('leaves %s to the button itself while it is not pressed', (key) => {
    const control = mount(
      '<button type="button" data-armed-tool-control aria-pressed="false">Add steps</button>',
    )

    expect(belongsElsewhere(control, key)).toBe(true)
  })

  it.each(['Enter', ' '])('leaves %s to a pressed button that does not mark itself', (key) => {
    const control = mount('<button type="button" aria-pressed="true">Toggle</button>')

    expect(belongsElsewhere(control, key)).toBe(true)
  })
})
