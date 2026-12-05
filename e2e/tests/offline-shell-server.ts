import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { createStaticServer } from '../../scripts/serve-static.mjs'

const LOOPBACK_ADDRESS = '127.0.0.1'
const ANY_FREE_PORT = 0

export interface OfflineShellServer {
  /** The address the pages open, for example `http://localhost:41234`. */
  readonly origin: string
  /** Close the listener and drop every open connection, so the next request fails at once. */
  stop(): Promise<void>
  /** Serve another folder on the port the server first took, so the origin does not change. */
  restart(folder: string): Promise<void>
}

/** Serve a build folder on a free port of localhost. */
export async function startOfflineShellServer(folder: string): Promise<OfflineShellServer> {
  const first = await listen(createStaticServer(folder), ANY_FREE_PORT)
  const port = (first.address() as AddressInfo).port
  let current: Server | undefined = first
  const stop = async (): Promise<void> => {
    if (current === undefined) return
    await close(current)
    current = undefined
  }
  const restart = async (nextFolder: string): Promise<void> => {
    await stop()
    current = await listen(createStaticServer(nextFolder), port)
  }
  return { origin: `http://localhost:${port}`, stop, restart }
}

function listen(server: Server, port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, LOOPBACK_ADDRESS, () => resolve(server))
  })
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
    server.closeAllConnections()
  })
}
