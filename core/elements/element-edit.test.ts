// core/elements/element-edit.test.ts
import { describe, expect, it } from 'vitest'
import { removableElements, translatableElements } from './element-edit'
import { createElementKindRegistry } from './element-kind'
import { testElementKind } from './element-kind-test-support'
import type { ElementRef } from './element-ref'

const KEEPS_PROJECT = (project: unknown) => project

const CASES = [
  { name: 'removableElements', field: 'remove', select: removableElements },
  { name: 'translatableElements', field: 'translate', select: translatableElements },
] as const

function ref(kind: string, id: string): ElementRef {
  return { kind, id }
}

describe.each(CASES)('$name', ({ field, select }) => {
  const registry = createElementKindRegistry([
    testElementKind({ id: 'capable', [field]: KEEPS_PROJECT }),
    testElementKind({ id: 'plain' }),
  ])

  it(`keeps a reference whose kind has ${field} and drops one whose kind has none`, () => {
    const selected = [ref('capable', 'a'), ref('plain', 'b')]

    expect(select(registry, selected)).toEqual([ref('capable', 'a')])
  })

  it('drops a reference whose kind is not in the registry', () => {
    const selected = [ref('unregistered', 'a'), ref('capable', 'b')]

    expect(select(registry, selected)).toEqual([ref('capable', 'b')])
  })

  it('keeps the order of the references', () => {
    const selected = [
      ref('capable', 'c'),
      ref('plain', 'x'),
      ref('capable', 'a'),
      ref('capable', 'b'),
    ]

    expect(select(registry, selected)).toEqual([
      ref('capable', 'c'),
      ref('capable', 'a'),
      ref('capable', 'b'),
    ])
  })

  it('gives an empty list for an empty selection', () => {
    expect(select(registry, [])).toEqual([])
  })
})
