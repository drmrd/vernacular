import { describe, expect, it } from 'vitest'

import { BUILTIN_ELEMENT_KINDS } from '../../core'
import { BUILTIN_ELEMENT_BUILDERS } from '../../engine'

// These kinds have a builder in the engine before they have an element kind descriptor in core.
// A kind leaves this list when its descriptor arrives.
const BUILT_AHEAD_OF_THEIR_DESCRIPTOR = ['wall', 'room', 'opening', 'furniture']

const builderKinds = () => BUILTIN_ELEMENT_BUILDERS.builders.map((builder) => builder.kind)
const coreKinds = () => BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)

describe('the registrations of the built-in element kinds', () => {
  it('has a builder for every kind of the core registry', () => {
    const withoutBuilder = coreKinds().filter((id) => !builderKinds().includes(id))

    expect(withoutBuilder).toEqual([])
  })

  it('has a core kind or a place on the built-ahead list behind every builder', () => {
    const unexplained = builderKinds().filter(
      (id) => !coreKinds().includes(id) && !BUILT_AHEAD_OF_THEIR_DESCRIPTOR.includes(id),
    )

    expect(unexplained).toEqual([])
  })

  it('keeps no kind on the built-ahead list once the core registry holds its descriptor', () => {
    const descriptorsArrived = BUILT_AHEAD_OF_THEIR_DESCRIPTOR.filter((id) =>
      coreKinds().includes(id),
    )

    expect(descriptorsArrived).toEqual([])
  })
})
