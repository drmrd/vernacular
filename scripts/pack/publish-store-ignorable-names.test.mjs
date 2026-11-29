// @vitest-environment node
import { describe, it } from 'vitest'
import { expectRefusal, loadFixture, memoryStore, publish } from './publish-store-test-support.mjs'

const IGNORABLE_CODE_POINTS = [
  ['U+00AD soft hyphen', '\u00AD'],
  ['U+034F combining grapheme joiner', '\u034F'],
  ['U+200C zero width non-joiner', '\u200C'],
  ['U+FE0F variation selector', '\uFE0F'],
  ['U+FEFF zero width no-break space', '\uFEFF'],
  ['U+E0001 language tag', '\u{E0001}'],
]

describe('publishPack with a name that holds a default-ignorable code point', () => {
  it.each(IGNORABLE_CODE_POINTS)(
    'refuses a pack ID containing %s and writes nothing',
    async (label, codePoint) => {
      const fixture = await loadFixture()
      const store = memoryStore()
      await publish(store, fixture)
      const manifest = { ...fixture.manifest, packId: `example-${codePoint}furniture` }

      await expectRefusal(store, () => publish(store, fixture, manifest), {
        label,
        reason: /cannot name a portable pack directory/,
      })
    },
  )
})
