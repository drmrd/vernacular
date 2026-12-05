import type { DocumentStore } from '../../storage'
import { findDocumentStore } from '../handle/find-document-store'
import type { OpenRequest, ReadFailed } from '../handle/handle-types'
import { storageUnavailable } from '../handle/thrown-failures'
import type { SessionPorts } from '../ports'
import { recentTarget } from './open-recent'

/** Where a project is kept: its store and the request that opens it. */
export interface Located {
  readonly ok: true
  readonly store: DocumentStore
  readonly request: OpenRequest
}

async function storeAt(ports: SessionPorts, request: OpenRequest): Promise<Located | ReadFailed> {
  const found = await findDocumentStore(ports, request)
  return found.ok ? { ok: true, store: found.store, request } : found
}

async function locateOrReject(ports: SessionPorts, id: string): Promise<Located | ReadFailed> {
  const target = await recentTarget(ports, id)
  return target.ok ? storeAt(ports, target.request) : target
}

/** The project's store and request, found as the recent list finds them. Never rejects. */
export function locate(ports: SessionPorts, id: string): Promise<Located | ReadFailed> {
  return locateOrReject(ports, id).catch(storageUnavailable)
}
