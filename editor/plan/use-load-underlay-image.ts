import { useCallback } from 'react'
import { createUnderlay, placeUnderlay, type AssetReference } from '../../core'
import { useActiveFloorId, type AssetCache, type EditorSession } from '../../bridge'
import type { NotifyUser } from './notify-user'
import { rejectionMessage } from './rejection-message'

// The write-on-load half of the underlay persistence round trip: pick a raster
// file, decode it, persist its source bytes through the asset cache, and place
// the underlay on the active floor. The resolve-on-open half lives in
// `use-resolve-underlays.ts`. See ADR-0042.

type BitmapCache = Map<string, ImageBitmap>

const HEX_RADIX = 16
const HEX_BYTE_WIDTH = 2

// Hex-encode the SHA-256 digest of the image bytes; this is the content hash the
// asset reference and the bitmap cache key share.
async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(HEX_RADIX).padStart(HEX_BYTE_WIDTH, '0'))
    .join('')
}

export interface LoadImageOptions {
  session: EditorSession
  cache: BitmapCache
  assets: AssetCache
  notify: NotifyUser
}

/** The load options, plus the one member the hook resolves from the editor. Extending
 *  rather than restating the options keeps the two shapes in step by construction. */
interface LoadImageDeps extends LoadImageOptions {
  // The floor the loaded underlay is placed on (the active floor); null before any
  // floor is selected.
  activeFloorId: string | null
}

// The two reasons a picked image never reaches the floor, in the words the user reads.
const MISSING_FLOOR_MESSAGE = 'Add a floor before loading an underlay.'
const UNREADABLE_IMAGE_MESSAGE = 'That image could not be loaded. Choose a PNG or JPEG file.'

const UNSTORED_IMAGE_MESSAGE =
  'This image could not be stored, so it will be lost when you reload the page or open another project. ' +
  'Free some storage space, then load the image again.'

// Persist the underlay's source bytes through the asset cache. Best-effort: a failed
// put does not block placing the underlay, because the in-memory bitmap still renders
// for this session. Resolves to whether the bytes are stored (ADR-0042).
async function persistUnderlayBytes(
  assets: AssetCache,
  contentHash: string,
  bytes: ArrayBuffer,
): Promise<boolean> {
  try {
    await assets.put(contentHash, new Uint8Array(bytes))
    return true
  } catch (error) {
    console.error('Failed to persist underlay image bytes', error)
    return false
  }
}

type StoreAnswer = 'stored' | 'missing' | 'unknown'

async function askStore(assets: AssetCache, contentHash: string): Promise<StoreAnswer> {
  try {
    return (await assets.has(contentHash)) ? 'stored' : 'missing'
  } catch {
    return 'unknown'
  }
}

interface StoreOutcome {
  isStored: boolean
  /** An earlier load decoded the image, and this one does not find it already stored. */
  wasLeftUnstored: boolean
}

// The put runs also when the store already has the image: the store does not check the bytes it
// holds, so loading a damaged image again is how the user repairs it. A put that fails, on a
// full disk for example, leaves the stored file in place, so that image still counts as stored.
async function storeImageBytes(
  { cache, assets }: LoadImageDeps,
  contentHash: string,
  bytes: ArrayBuffer,
): Promise<StoreOutcome> {
  const wasDecoded = cache.has(contentHash)
  const answer = await askStore(assets, contentHash)
  const isStored = (await persistUnderlayBytes(assets, contentHash, bytes)) || answer === 'stored'
  return { isStored, wasLeftUnstored: wasDecoded && (answer === 'missing' || !isStored) }
}

function floorShowsImage(session: EditorSession, floorId: string, contentHash: string): boolean {
  return session
    .getProject()
    .floors.some(
      (floor) =>
        floor.id === floorId &&
        floor.underlays.some(
          ({ source }) => source.kind === 'raster' && source.image.contentHash === contentHash,
        ),
    )
}

// Decode the chosen file, cache the bitmap under its content hash, persist the
// source bytes through the asset cache, and dispatch a place-underlay command
// onto the active floor (falling back to the first floor before any floor is
// selected). No floor means nothing to place, so the load is dropped and the user
// is told to add one. The image bytes are read once: the same buffer feeds the
// content hash, the bitmap decode, and the durable write. A failed read, hash, or
// decode is logged and reported to the user through notify, and so is the sentence of a rule
// that refuses the placement. A placed image whose bytes were not stored is reported too.
// Loading that image again stores its bytes and places no second copy, because the user may
// have calibrated the first and traced on it. Without a cached bitmap the load does place,
// since only the dispatch repaints the plan.
export async function loadImageFile(file: File, deps: LoadImageDeps): Promise<void> {
  const floorId = deps.activeFloorId ?? deps.session.getProject().floors[0]?.id
  if (floorId === undefined) {
    deps.notify(MISSING_FLOOR_MESSAGE)
    return
  }
  try {
    const bytes = await file.arrayBuffer()
    const contentHash = await sha256Hex(bytes)
    const bitmap = await createImageBitmap(new Blob([bytes], { type: file.type }))
    const { isStored, wasLeftUnstored } = await storeImageBytes(deps, contentHash, bytes)
    deps.cache.set(contentHash, bitmap)
    if (wasLeftUnstored && floorShowsImage(deps.session, floorId, contentHash)) {
      if (!isStored) deps.notify(UNSTORED_IMAGE_MESSAGE)
      return
    }
    const image: AssetReference = { scope: 'project', contentHash }
    const underlay = createUnderlay({ image, width: bitmap.width, height: bitmap.height })
    const refusal = rejectionMessage(deps.session.dispatch(placeUnderlay(floorId, underlay)))
    if (refusal !== null) deps.notify(refusal)
    else if (!isStored) deps.notify(UNSTORED_IMAGE_MESSAGE)
  } catch (error) {
    console.error('Failed to load underlay image', error)
    deps.notify(UNREADABLE_IMAGE_MESSAGE)
  }
}

// A transient file input clicked programmatically; created per pick so it does
// not need to live in the React tree.
function pickImageFile(onFile: (file: File) => void): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (file) {
      onFile(file)
    }
  })
  input.click()
}

/** Open a file picker and run the write-on-load round trip for the chosen image. */
export function useLoadImage({ session, cache, assets, notify }: LoadImageOptions): () => void {
  const activeFloorId = useActiveFloorId()
  return useCallback(() => {
    pickImageFile((file) => {
      void loadImageFile(file, { session, cache, assets, activeFloorId, notify })
    })
  }, [session, cache, assets, activeFloorId, notify])
}
