// What the tests of ruleBreaksOf share: a stored project that breaks one rule, described by the
// change that makes the schema fixture break it and by the elements then at fault.

import { schemaFixture } from '../commands/testing/schema-fixture'
import type { ElementRef } from '../elements/element-ref'
import type { RuleName } from './rejection'
import type { Floor, Project } from './types'

/** A stored project that breaks the rule `rule`, with the rule kept as a literal type. */
export interface StoredBreak<Name extends RuleName = RuleName> {
  readonly rule: Name
  /** What is stored, in words that finish "lists one break for ...". */
  readonly what: string
  readonly change: (project: Project) => void
  readonly elements: readonly ElementRef[]
}

export function storedBreak<Name extends RuleName>(
  rule: Name,
  what: string,
  faults: Pick<StoredBreak, 'change' | 'elements'>,
): StoredBreak<Name> {
  return { rule, what, ...faults }
}

/** The schema fixture with the changes made to it. */
export function storedProject(...changes: StoredBreak['change'][]): Project {
  const project = schemaFixture()
  for (const change of changes) change(project)
  return project
}

export function groundFloorOf(project: Project): Floor {
  const [ground] = project.floors
  if (ground === undefined) throw new Error('the fixture has a ground floor')
  return ground
}

/** The item of a fixture collection that has the id. */
export function itemOf<Item extends { id: string }>(
  items: readonly Item[] | undefined,
  id: string,
): Item {
  const found = items?.find((item) => item.id === id)
  if (found === undefined) throw new Error(`the fixture has no ${id}`)
  return found
}
