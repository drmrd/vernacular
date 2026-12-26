import { describe, expect, it } from 'vitest'
import { contentHashesIn, storedContentHashes } from '../index'

const bytesOfText = (text: string) => new TextEncoder().encode(text)
const bytesOfValue = (value: unknown) => bytesOfText(JSON.stringify(value))

describe('the content hashes in a value', () => {
  it('gives every text value under a contentHash key, at any depth', () => {
    const value = {
      contentHash: 'at-the-top',
      floors: [
        { underlays: [{ source: { image: { scope: 'user', contentHash: 'deep' } } }] },
        { underlays: [{ image: { scope: 'user', contentHash: 'older-shape' } }] },
      ],
      again: { contentHash: 'deep' },
      under: { contentHash: { contentHash: 'under-another' } },
    }

    expect([...contentHashesIn(value)].sort()).toEqual([
      'at-the-top',
      'deep',
      'older-shape',
      'under-another',
    ])
  })

  it('leaves out a contentHash that is not text, and text under another key', () => {
    const value = [{ contentHash: 7 }, { contentHash: null }, { hash: 'other' }, 'loose']

    expect([...contentHashesIn(value)]).toEqual([])
  })

  it('visits an object that stands in two places once', () => {
    let reads = 0
    const shared = {
      get part() {
        reads += 1
        return { contentHash: 'shared' }
      },
    }

    const hashes = contentHashesIn({ first: shared, second: [shared] })

    expect([...hashes]).toEqual(['shared'])
    expect(reads).toBe(1)
  })

  it('ends on an object that holds itself', () => {
    const value: Record<string, unknown> = { contentHash: 'once' }
    value.itself = value
    value.list = [value]

    expect([...contentHashesIn(value)]).toEqual(['once'])
  })
})

describe('the content hashes in stored bytes', () => {
  it('gives the hashes of a stored JSON object, whatever its shape', () => {
    const bytes = bytesOfValue({ floors: [{ image: { contentHash: 'stored' } }] })

    expect([...(storedContentHashes(bytes) ?? [])]).toEqual(['stored'])
  })

  it('gives no hash, and not undefined, for a JSON object that names none', () => {
    expect(storedContentHashes(bytesOfValue({}))).toEqual(new Set())
  })

  it.each([
    ['text that is not JSON', bytesOfText('{ not json')],
    ['an empty file', new Uint8Array()],
    ['an array', bytesOfValue([{ contentHash: 'in-a-list' }])],
    ['a text', bytesOfValue('contentHash')],
    ['null', bytesOfValue(null)],
  ])('gives undefined for %s', (_name, bytes) => {
    expect(storedContentHashes(bytes)).toBeUndefined()
  })
})
