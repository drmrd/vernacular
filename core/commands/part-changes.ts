import { NO_CHANGES } from './change-set'
import type { ChangeSet } from './change-set'
import type { DocumentPatch, SliceValue } from './document-patch'
import { sameContentAtEveryDepth } from './same-content'

/**
 * A change set that names each changed top-level key as a part. It reads any document, because it
 * knows no kinds of elements.
 */
export function partChanges(patch: DocumentPatch): ChangeSet {
  return { ...NO_CHANGES, parts: changedParts(patch) }
}

/**
 * The keys of the patch whose content differs. A key that one side does not have is among them,
 * unless the other side holds undefined under it (ADR-0319).
 */
export function changedParts(patch: DocumentPatch): readonly string[] {
  return patch.filter(({ before, after }) => !holdSameContent(before, after)).map(({ key }) => key)
}

function holdSameContent(one: SliceValue, other: SliceValue): boolean {
  return sameContentAtEveryDepth(valueOf(one), valueOf(other))
}

function valueOf(slice: SliceValue): unknown {
  return slice.present ? slice.value : undefined
}
