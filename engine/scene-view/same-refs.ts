/** Whether two arrays hold the same elements in the same order by reference. */
export function sameRefs<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}
