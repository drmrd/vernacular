import { readManifestFromDisk } from './vernacular-pack.mjs'

export function publicationFrom(publishPack) {
  return async (packDir) => ({ manifest: await readManifestFromDisk(packDir), publishPack })
}
