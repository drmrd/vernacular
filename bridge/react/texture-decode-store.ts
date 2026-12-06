import { markCacheHeld, type ImageTextureOptions, type TextureAppearance } from '../../engine'

type Texture = TextureAppearance['texture']

export interface DecodeSlot {
  readonly key: string
  readonly pending: Promise<Texture>
  texture?: Texture
  holders: number
}

export interface TextureDecoder {
  decode(bytes: Uint8Array, options: ImageTextureOptions): Promise<Texture>
  dispose(texture: Texture): void
}

/**
 * Shares one decode among every holder of the same decode key. A texture is freed when the last
 * holder lets go after the decode has settled; a failed decode frees nothing.
 */
export class TextureDecodeStore {
  readonly #slots = new Map<string, DecodeSlot>()
  readonly #decoder: TextureDecoder
  #disposed = false

  constructor(decoder: TextureDecoder) {
    this.#decoder = decoder
  }

  hold(key: string, bytes: Uint8Array, options: ImageTextureOptions): DecodeSlot {
    const slot = this.#slots.get(key) ?? this.#startDecode(key, bytes, options)
    slot.holders += 1
    return slot
  }

  /**
   * Drops one hold. Call it only after the slot's decode has settled: a `letGo` that leaves no
   * holder before the settle frees nothing, and the texture stays until the next `hold` or
   * `dispose()`.
   */
  letGo(slot: DecodeSlot): void {
    slot.holders -= 1
    if (slot.holders > 0 || !slot.texture || this.#slots.get(slot.key) !== slot) return
    this.#slots.delete(slot.key)
    this.#decoder.dispose(slot.texture)
  }

  /**
   * Frees every settled texture and frees a pending one when it settles. A hold taken after
   * `dispose()` still decodes, and shares a slot whose texture is already freed until the next
   * `dispose()`.
   */
  dispose(): void {
    this.#disposed = true
    for (const { texture } of this.#slots.values()) if (texture) this.#decoder.dispose(texture)
    this.#slots.clear()
  }

  #startDecode(key: string, bytes: Uint8Array, options: ImageTextureOptions): DecodeSlot {
    const slot: DecodeSlot = {
      key,
      holders: 0,
      pending: this.#decoder.decode(bytes, options).then((texture) => this.#settle(slot, texture)),
    }
    void slot.pending.catch(() => {
      if (this.#slots.get(key) === slot) this.#slots.delete(key)
    })
    this.#slots.set(key, slot)
    return slot
  }

  #settle(slot: DecodeSlot, texture: Texture): Texture {
    markCacheHeld(texture)
    if (this.#disposed) this.#decoder.dispose(texture)
    else slot.texture = texture
    return texture
  }
}
