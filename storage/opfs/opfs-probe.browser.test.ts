import { expect, it } from 'vitest'
import { findOriginPrivateRoot } from './opfs-probe'

it('finds the root of the origin private file system of the test browser', async () => {
  await expect(findOriginPrivateRoot()).resolves.toMatchObject({ kind: 'directory' })
})
