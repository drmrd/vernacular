/** The number after the first id that repeats another: `floor-ground-2`. */
const FIRST_REPEAT_NUMBER = 2

/**
 * The id with the lowest number after it that gives an id not taken, which is taken from then on.
 * The same input gives the same id.
 */
export function takeFreeIdFrom(id: string, taken: Set<string | undefined>): string {
  let number = FIRST_REPEAT_NUMBER
  while (taken.has(`${id}-${number}`)) {
    number += 1
  }
  const freeId = `${id}-${number}`
  taken.add(freeId)
  return freeId
}
