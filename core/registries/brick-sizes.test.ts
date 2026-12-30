import { describe, expect, it } from 'vitest'
// Imports through the core barrel on purpose, to pin the public exports.
import { builtinBrickSizes, DEFAULT_BRICK_SIZE, getEntry, type NamedBrickSize } from '../index'

type Description = Pick<NamedBrickSize, 'id' | 'name' | 'group' | 'note'>

const madeToday = (id: string, name: string, note: string): Description => ({
  id,
  name,
  group: 'made-today',
  note,
})

const older = (id: string, name: string, note: string): Description => ({
  id,
  name,
  group: 'older',
  note,
})

const DESCRIPTIONS: Description[] = [
  madeToday(
    'modular',
    'Modular',
    '7 5/8 by 2 1/4 in., 3/8 in. joint (nominal 8 by 2 2/3 in.). The usual brick of the United States today.',
  ),
  madeToday(
    'us-standard',
    'Standard, 1920',
    '8 by 2 1/4 in., 3/8 in. joint. The United States standard from about 1920, still made.',
  ),
  madeToday(
    'engineer-modular',
    'Engineer modular',
    '7 5/8 by 2 13/16 in., 3/8 in. joint. A taller brick of today, five courses in 16 in.',
  ),
  madeToday(
    'norman',
    'Norman',
    '11 5/8 by 2 1/4 in., 3/8 in. joint (nominal 12 by 2 2/3 in.). Around 1920 it was 12 by 2 3/4 in. Usually laid in one-third running bond.',
  ),
  madeToday(
    'roman',
    'Roman',
    '11 5/8 by 1 5/8 in., 3/8 in. joint (nominal 12 by 2 in.). The long, low brick as it is made today. Usually laid in one-third running bond.',
  ),
  madeToday(
    'uk-metric',
    'UK metric',
    '215 by 65 mm, 10 mm joint. The usual brick of the United Kingdom today.',
  ),
  older(
    'us-common-1889',
    'Common brick, 1889',
    '8 1/4 by 2 1/4 in., 1/4 in. joint. The United States trade standard for common brick by 1889.',
  ),
  older(
    'us-common-new-england',
    'Common brick, New England',
    '7 3/4 by 2 1/4 in., 1/4 in. joint. About average for New England in the 1890s.',
  ),
  older(
    'us-common-west',
    'Common brick, Western States',
    '8 1/2 by 2 1/2 in., 1/4 in. joint. Usual in most of the Western States in the 1890s.',
  ),
  older(
    'us-face-1900',
    'Pressed face brick',
    '8 3/8 by 2 3/8 in., 3/16 in. joint. The smooth front brick of the 1890s, with thin joints.',
  ),
  older(
    'roman-1889',
    'Roman, 1889',
    '12 by 1 1/2 in., 1/4 in. joint. The size the United States trade adopted in 1889.',
  ),
  older(
    'us-handmade-1700s',
    'Handmade, early 1700s',
    '9 by 2 1/2 in., 1/2 in. joint. Set by law in 1703 and 1711; later bricks were often smaller. Measure yours.',
  ),
]

interface SizeRow {
  id: string
  source: string
  length: number
  width: number
  joint: number
  course: number
}

type Measures = readonly [length: number, width: number, joint: number, course: number]

const sizeRow = (id: string, source: string, [length, width, joint, course]: Measures) => ({
  id,
  source,
  length,
  width,
  joint,
  course,
})

const NOTE_10_TABLE_1 = 'BIA Technical Note 10, Table 1'
const NOTE_10_TABLE_2 = 'BIA Technical Note 10, Table 2'
const UK_GUIDE = 'Brick Development Association, Designing to Brickwork Dimensions, 2023'
const KIDDER_COMMON =
  'Kidder, Building Construction and Superintendence, 1898, sections 230 and 234'
const KIDDER_FACE = 'Kidder, Building Construction and Superintendence, 1898, sections 230 and 235'
const HOOL = 'Hool and Johnson, Handbook of Building Construction, 1920; joint from Kidder, 235'
const COLONIAL =
  'the Massachusetts act of 1711; joint from National Park Service Preservation Brief 2'

const SIZES: SizeRow[] = [
  sizeRow('modular', NOTE_10_TABLE_1, [193.7, 92.1, 9.5, 67.7]),
  sizeRow('us-standard', NOTE_10_TABLE_2, [203.2, 92.1, 9.5, 67.7]),
  sizeRow('engineer-modular', NOTE_10_TABLE_1, [193.7, 92.1, 9.5, 81.3]),
  sizeRow('norman', NOTE_10_TABLE_1, [295.3, 92.1, 9.5, 67.7]),
  sizeRow('roman', NOTE_10_TABLE_1, [295.3, 92.1, 9.5, 50.8]),
  sizeRow('uk-metric', UK_GUIDE, [215, 102.5, 10, 75]),
  sizeRow('us-common-1889', KIDDER_COMMON, [209.6, 101.6, 6.4, 63.5]),
  sizeRow('us-common-new-england', KIDDER_COMMON, [196.9, 95.3, 6.4, 63.5]),
  sizeRow('us-common-west', KIDDER_COMMON, [215.9, 104.8, 6.4, 69.9]),
  sizeRow('us-face-1900', KIDDER_FACE, [212.7, 104.8, 4.8, 65.1]),
  sizeRow('roman-1889', HOOL, [304.8, 101.6, 6.4, 44.5]),
  sizeRow('us-handmade-1700s', COLONIAL, [228.6, 101.6, 12.7, 76.2]),
]

/** `height` is what `courses` courses of the brick measure in the source. */
const COURSINGS = [
  { id: 'modular', courses: 3, height: 203.2, source: NOTE_10_TABLE_1 },
  { id: 'us-standard', courses: 3, height: 203.2, source: NOTE_10_TABLE_2 },
  { id: 'norman', courses: 3, height: 203.2, source: NOTE_10_TABLE_1 },
  { id: 'engineer-modular', courses: 5, height: 406.4, source: NOTE_10_TABLE_1 },
  { id: 'roman', courses: 2, height: 101.6, source: NOTE_10_TABLE_1 },
  { id: 'uk-metric', courses: 1, height: 75, source: UK_GUIDE },
]

const entries = (): NamedBrickSize[] => Object.values(builtinBrickSizes.entries)

function sizeOf(id: string): NamedBrickSize {
  const entry = getEntry(builtinBrickSizes, id)
  if (!entry) throw new Error(`brick size ${id} is not listed`)
  return entry
}

/** A stored size is told by its length, its joint, and its course. */
function isAlike(first: NamedBrickSize, second: NamedBrickSize): boolean {
  return [
    first.brick.length - second.brick.length,
    first.brick.joint - second.brick.joint,
    first.courseHeight - second.courseHeight,
  ].every((difference) => Math.abs(difference) <= 0.4)
}

describe('builtinBrickSizes', () => {
  it('lists six sizes made today and then six older ones, each with its name and note', () => {
    expect(entries().map(({ id, name, group, note }) => ({ id, name, group, note }))).toEqual(
      DESCRIPTIONS,
    )
    expect(Object.keys(builtinBrickSizes.entries)).toEqual(DESCRIPTIONS.map(({ id }) => id))
  })

  it('takes the modular brick as the default size', () => {
    expect(DEFAULT_BRICK_SIZE).toBe(sizeOf('modular'))
  })

  it.each(SIZES)('gives $id the size of $source', ({ id, length, width, joint, course }) => {
    const { brick, courseHeight } = sizeOf(id)

    expect(brick.length).toBeCloseTo(length, 1)
    expect(brick.width).toBeCloseTo(width, 1)
    expect(brick.joint).toBeCloseTo(joint, 1)
    expect(courseHeight).toBeCloseTo(course, 1)
  })

  it.each(COURSINGS)(
    'courses $id as $source does: $courses in $height mm',
    ({ id, courses, height }) => {
      expect(Math.abs(courses * sizeOf(id).courseHeight - height)).toBeLessThanOrEqual(0.3)
    },
  )

  it(`gives uk-metric the module of 225 mm of ${UK_GUIDE}`, () => {
    const { brick } = sizeOf('uk-metric')

    expect(Math.abs(brick.length + brick.joint - 225)).toBeLessThanOrEqual(0.3)
  })

  it('holds no two sizes within 0.4 mm of each other, so a stored size has one name at most', () => {
    const all = entries()
    const alike = all.flatMap((first, index) =>
      all
        .slice(index + 1)
        .filter((second) => isAlike(first, second))
        .map((second) => [first.id, second.id]),
    )

    expect(all).toHaveLength(12)
    expect(alike).toEqual([])
  })

  it('has in every size a joint thinner than the course, and a short note', () => {
    for (const { brick, courseHeight, note } of entries()) {
      expect(brick.joint).toBeLessThan(courseHeight)
      expect(note.length).toBeLessThanOrEqual(160)
    }
  })

  it('names one-third running bond for norman and roman alone (BIA Technical Note 10)', () => {
    const named = entries().filter(({ note }) => note.includes('one-third running bond'))

    expect(named.map(({ id }) => id)).toEqual(['norman', 'roman'])
  })
})
