import { useSyncExternalStore, type ReactElement } from 'react'

export interface OwnedValue<Value> {
  subscribe: (listener: () => void) => () => void
  current: () => Value
}

interface FollowsOwnerProps<Value> {
  owner: OwnedValue<Value>
  field: (value: Value) => ReactElement
}

/** Renders the field again with each value its owner comes to hold. */
export function FollowsOwner<Value>({ owner, field }: FollowsOwnerProps<Value>): ReactElement {
  return field(useSyncExternalStore(owner.subscribe, owner.current))
}
