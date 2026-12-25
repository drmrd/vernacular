import type { DecodedDocument, DecodeFailure } from '../../core'
import type { SecondFileState } from './second-file'

/** Why a read gave no document. */
export type StoreReadFailure =
  | { readonly kind: 'not-found' }
  | {
      readonly kind: 'decode'
      readonly decode: DecodeFailure
      /** The plan file has no bytes. */
      readonly emptyFile?: true
    }

/** The outcome of reading one project: its decoded document, or why there is none. */
export type StoreRead =
  | {
      readonly ok: true
      readonly value: DecodedDocument
      readonly lastChangedAt?: string
      /** Absent when the project has no second file at or below the build's version. */
      readonly secondFile?: SecondFileState
    }
  | { readonly ok: false; readonly failure: StoreReadFailure }

export type DecodedRead = Extract<StoreRead, { readonly ok: true }>

/** A stored document file with the outcome of decoding exactly those bytes. */
export type StoredRead =
  | { readonly decoded: DecodedRead }
  | { readonly failure: DecodeFailure; readonly emptyFile?: true }

export function toStoreRead(stored: StoredRead | undefined): StoreRead {
  if (stored === undefined) {
    return { ok: false, failure: { kind: 'not-found' } }
  }
  if ('decoded' in stored) {
    return stored.decoded
  }
  const { failure: decode, ...emptyFile } = stored
  return { ok: false, failure: { kind: 'decode', decode, ...emptyFile } }
}
