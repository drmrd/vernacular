import { describe, expect, it } from 'vitest'

import { BUILTIN_ELEMENT_KINDS } from '../../core'
import { BUILTIN_ELEMENT_BUILDERS } from '../../engine'

// These kinds have a builder in the engine before they have an element kind descriptor in core.
// A kind leaves this list when its descriptor arrives.
const BUILT_AHEAD_OF_THEIR_DESCRIPTOR: readonly string[] = []
// These kinds are drawn in the plan only, so the engine has no builder for them. The stair
// leaves this list when its 3D builder arrives.
const DRAWN_IN_THE_PLAN_ONLY = ['dimension', 'stair', 'underlay']

const builderKinds = () => BUILTIN_ELEMENT_BUILDERS.builders.map((builder) => builder.kind)
const coreKinds = () => BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)

describe('the registrations of the built-in element kinds', () => {
  it('has a builder for every kind of the core registry', () => {
    const withoutBuilder = coreKinds().filter(
      (id) => !builderKinds().includes(id) && !DRAWN_IN_THE_PLAN_ONLY.includes(id),
    )

    expect(withoutBuilder).toEqual([])
  })

  it('has a core kind or a place on the built-ahead list behind every builder', () => {
    const unexplained = builderKinds().filter(
      (id) => !coreKinds().includes(id) && !BUILT_AHEAD_OF_THEIR_DESCRIPTOR.includes(id),
    )

    expect(unexplained).toEqual([])
  })

  it('draws every kind of the plan-only list in the plan, and builds none of them in 3D', () => {
    const misplaced = DRAWN_IN_THE_PLAN_ONLY.filter(
      (id) => !coreKinds().includes(id) || builderKinds().includes(id),
    )

    expect(misplaced).toEqual([])
  })

  it('keeps no kind on the built-ahead list once the core registry holds its descriptor', () => {
    const descriptorsArrived = BUILT_AHEAD_OF_THEIR_DESCRIPTOR.filter((id) =>
      coreKinds().includes(id),
    )

    expect(descriptorsArrived).toEqual([])
  })
})
