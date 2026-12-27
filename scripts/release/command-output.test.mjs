import { describe, expect, it } from 'vitest'
import { errorLine, warningLine } from './command-output.mjs'

describe.each([
  ['errorLine', errorLine, '::error'],
  ['warningLine', warningLine, '::warning'],
])('%s', (_, commandLine, command) => {
  it.each([
    ['a message of one line', 'No summary.', 'No summary.'],
    ['a percent sign and a second line', 'one 5%\ntwo\n', 'one 5%25%0Atwo'],
    ['a carriage return', 'one\r\ntwo\r\n', 'one%0D%0Atwo'],
    ['space around the message', '\n  padded  \n', 'padded'],
  ])('keeps %s on one command line', (_case, message, escaped) => {
    expect(commandLine('Release', message)).toBe(`${command} title=Release::${escaped}`)
  })
})
