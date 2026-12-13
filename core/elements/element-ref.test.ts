// core/elements/element-ref.test.ts
import { describe, expect, it } from 'vitest'
import { elementKey, parseElementKey, sameElement } from './element-ref'
import type { ElementRef } from './element-ref'
import { elementRefOf } from './element-ref-test-support'

describe('elementKey', () => {
  it('joins the kind and the id with a colon', () => {
    expect(elementKey({ kind: 'wall', id: 'w1' })).toBe('wall:w1')
  })
})

describe('parseElementKey', () => {
  it('keeps the colons of the id after the first colon', () => {
    expect(parseElementKey('room:floor-1:3')).toEqual({ kind: 'room', id: 'floor-1:3' })
  })

  it.each<ElementRef>([
    { kind: 'chimney', id: 'c1' },
    { kind: 'furniture', id: 'a:b:c' },
  ])('round-trips the key of $kind:$id', (ref) => {
    expect(parseElementKey(elementKey(ref))).toEqual(ref)
  })

  it.each(['wall', ':w1', 'wall:', ''])('gives null for the malformed key %j', (key) => {
    expect(parseElementKey(key)).toBeNull()
  })
})

describe('sameElement', () => {
  const wall: ElementRef = { kind: 'wall', id: 'w1' }

  it('is true for two objects with equal kind and id', () => {
    expect(sameElement(wall, { kind: 'wall', id: 'w1' })).toBe(true)
  })

  it('is false when the kind differs', () => {
    expect(sameElement(wall, { kind: 'room', id: 'w1' })).toBe(false)
  })

  it('is false when the id differs', () => {
    expect(sameElement(wall, { kind: 'wall', id: 'w2' })).toBe(false)
  })
})

describe('elementRefOf', () => {
  it('reads the kind and the id from a key', () => {
    expect(elementRefOf('room:floor-1:3')).toEqual({ kind: 'room', id: 'floor-1:3' })
  })

  it.each(['wall', ':w1', 'wall:', ''])('throws for the text %j, which is not a key', (text) => {
    expect(() => elementRefOf(text)).toThrow(/not an element key/i)
  })
})
