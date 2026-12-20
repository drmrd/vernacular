/** The join of two items, or undefined for two that stay apart. */
export type JoinOfTwo<Item> = (first: Item, second: Item) => Item | undefined

/** The items with `item` added, joined with every one that it joins with. */
function withItemJoined<Item>(items: readonly Item[], item: Item, join: JoinOfTwo<Item>): Item[] {
  for (const [index, existing] of items.entries()) {
    const joined = join(existing, item)
    if (joined !== undefined) {
      return withItemJoined(
        items.filter((_, other) => other !== index),
        joined,
        join,
      )
    }
  }
  return [...items, item]
}

/** The items with two joined into one wherever `join` gives one for them, until none are left. */
export function joinedInPairs<Item>(items: readonly Item[], join: JoinOfTwo<Item>): Item[] {
  return items.reduce<Item[]>((joined, item) => withItemJoined(joined, item, join), [])
}
