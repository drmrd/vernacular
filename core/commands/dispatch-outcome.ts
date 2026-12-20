import type { Rejection } from '../model/rejection'
import type { ChangeSet } from './change-set'

/** What a dispatch, an undo, or a redo did to the document. */
export type DispatchOutcome =
  | { readonly status: 'applied'; readonly changes: ChangeSet }
  | { readonly status: 'unchanged' }
  | { readonly status: 'rejected'; readonly rejection: Rejection }
