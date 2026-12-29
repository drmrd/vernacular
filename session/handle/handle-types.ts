import type { DecodeFailure, Project, RepairOffer, RuleBreak } from '../../core'
import type { ProjectLocation, ProjectSnapshots, TwoDocumentFiles } from '../../storage'
import type { AutosaveStatus } from '../autosave/create-autosave'
import type { EditorSession } from '../editor-session/editor-session'

/** Why a project could not be read for an open. */
export type ReadFailure =
  | { readonly kind: 'open-elsewhere' | 'not-found' | 'folder-permission' | 'folder-unavailable' }
  | {
      readonly kind: 'did-not-open'
      readonly decode: DecodeFailure
      /** A repair that would let the document open, when there is one. */
      readonly repair?: RepairOffer
    }
  | { readonly kind: 'storage-unavailable'; readonly message: string }

/** Why a project did not open. */
export type OpenFailure =
  | ReadFailure
  /** The main file and a second file both read, and the user has not said which to keep. */
  | { readonly kind: 'two-files'; readonly files: TwoDocumentFiles }

/**
 * Whether the changes of an open project are stored, whether the store outlives the tab, and
 * whether they are stored in a second plan file.
 */
export type SaveStatus = AutosaveStatus | 'tab-only' | 'second-file'

/** How a save ended: stored, or not stored with the reason. */
export type SaveOutcome = { readonly ok: true } | { readonly ok: false; readonly message: string }

/** Something the user should hear about an open project, given once for each handle. */
export type HandleNotice =
  | 'saved-by-newer-build'
  | 'saved-with-faults'
  | 'recovery-copy-kept'
  | 'saved-in-second-file'
  | 'unreadable-file-replaced'
  | 'breaks-rules'
  | 'edit-refused-after-close'
  | 'floor-id-replaced'

/** One open project: its session, its save state, and the lock that keeps it in this tab. */
export interface DocumentHandle {
  readonly id: string
  readonly location: ProjectLocation
  /** True when the store keeps the project after the browser closes. */
  readonly durable: boolean
  readonly session: EditorSession
  readonly snapshots: ProjectSnapshots
  /** The rules that the project broke when it opened. An edit does not change the list. */
  readonly ruleBreaks: readonly RuleBreak[]
  /** The present save status. */
  saveStatus(): SaveStatus
  /** True while the last save that worked has no recovery copy behind it: its snapshot could not be
   *  written, and no snapshot has been written since. */
  recoveryCopyMissing(): boolean
  /** Calls the listener each time the save status or `recoveryCopyMissing()` changes. Returns a
   *  function that removes it. */
  subscribe(listener: () => void): () => void
  /** Delivers each notice once. Returns a function that removes the listener. */
  onNotice(listener: (notice: HandleNotice) => void): () => void
  /** Stores the present project now, also when nothing changed. Resolves not ok when that write
   *  fails or when the handle is closed. Never rejects. */
  save(): Promise<SaveOutcome>
  /** Stores what may be unsaved: a change not stored yet, or the state after a write that failed.
   *  Then waits for the writes that run or wait and resolves with the outcome of the last of them,
   *  or not ok when the handle is closed. Never rejects. */
  flush(): Promise<SaveOutcome>
  /** Writes until nothing is unsaved and no write runs or waits, then ends autosave and frees the
   *  lock. When a write fails it resolves not ok, and the handle stays open with the lock. Calls
   *  that overlap share one attempt; on a closed handle it resolves ok and does nothing. */
  close(): Promise<SaveOutcome>
}

/** How a handle is opened, beyond which project. */
export interface OpenOptions {
  /** True for a handle that no editor shows: its saves write no recovery snapshot, remove none. */
  readonly leaveSnapshots?: boolean
}

/** An open that failed, with the reason. */
export interface OpenFailed {
  readonly ok: false
  readonly failure: OpenFailure
}

/** A read for an open that failed, with the reason. */
export interface ReadFailed extends OpenFailed {
  readonly failure: ReadFailure
}

/** The handle of a project that opened, or why it did not open. */
export type OpenResult = { readonly ok: true; readonly handle: DocumentHandle } | OpenFailed

/** Which project to open, and where it is kept. */
export interface OpenRequest {
  readonly id: string
  readonly location: ProjectLocation
  /**
   * When set, a missing project starts from this document instead of failing. So does a workspace
   * project with an empty plan file beside a copy that restores, and the read removes that file.
   */
  readonly create?: () => Project
  /** True when the read that gave the project of `create` gave one of its floors a new id. */
  readonly floorIdsReplaced?: boolean | undefined
  /** True opens the main file without asking when a second file sits beside it. */
  readonly keepBothFiles?: boolean
}
