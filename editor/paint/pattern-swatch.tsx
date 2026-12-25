import { useLayoutEffect, useRef } from 'react'
import { rasterPatternSwatch, type Color, type PatternMotif } from '../../core'
import './pattern-swatch.css'

/** More pixels than the swatch takes in CSS, so that it stays sharp on a dense screen. */
const SWATCH_SIZE = { width: 192, height: 128 }

export interface PatternSwatchProps {
  motif: PatternMotif
  colors: readonly Color[]
}

/** A small picture of a pattern. It is decoration: the choice around it carries the name. */
export function PatternSwatch({ motif, colors }: PatternSwatchProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    const image = context.createImageData(SWATCH_SIZE.width, SWATCH_SIZE.height)
    image.data.set(rasterPatternSwatch(motif, colors, SWATCH_SIZE).pixels)
    context.putImageData(image, 0, 0)
  }, [motif, colors])

  return <canvas ref={canvasRef} className="pattern-swatch" aria-hidden="true" {...SWATCH_SIZE} />
}
