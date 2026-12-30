// Test-only support for the suites that pin the order of controls on screen.
import { expect } from 'vitest'

/** The elements stand in the document in the order given. */
export function expectInOrder(elements: Element[]): void {
  const all = Array.from(document.querySelectorAll('*'))
  const places = elements.map((element) => all.indexOf(element))
  expect(places).toEqual([...places].sort((first, second) => first - second))
}
