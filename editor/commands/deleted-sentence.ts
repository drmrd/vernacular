import { elementKey, type ElementRef } from '../../core'

/**
 * What the live region says after a delete: the label of a single element, by element key, or the
 * number of elements.
 */
export function deletedSentence(
  elements: readonly ElementRef[],
  labels: ReadonlyMap<string, string>,
): string {
  const [first] = elements
  if (elements.length !== 1 || first === undefined) return `Deleted ${elements.length} elements`
  return `Deleted ${labels.get(elementKey(first)) ?? '1 element'}`
}
