import type { DirectoryPort } from '../fs/directory-port'

/** The file that each case stores before the connection is lost. */
export const STORED_PATH = 'a/doc.json'
export const STORED_BYTES = Uint8Array.of(1)

const NEW_BYTES = Uint8Array.of(2)

/** Every operation of the port, with what it gives when it succeeds on the stored file. */
export const OPERATIONS_ON_THE_STORED_FILE = [
  {
    operation: 'writeFile',
    run: async (directory: DirectoryPort) => {
      await directory.writeFile(STORED_PATH, NEW_BYTES)
      return directory.readFile(STORED_PATH)
    },
    expected: NEW_BYTES,
  },
  {
    operation: 'readFile',
    run: (directory: DirectoryPort) => directory.readFile(STORED_PATH),
    expected: STORED_BYTES,
  },
  { operation: 'list', run: (directory: DirectoryPort) => directory.list(''), expected: ['a'] },
  {
    operation: 'modifiedAt',
    run: async (directory: DirectoryPort) => typeof (await directory.modifiedAt(STORED_PATH)),
    expected: 'string',
  },
  {
    operation: 'byteLengthOf',
    run: (directory: DirectoryPort) => directory.byteLengthOf(STORED_PATH),
    expected: STORED_BYTES.byteLength,
  },
  {
    operation: 'removeFile',
    run: async (directory: DirectoryPort) => {
      await directory.removeFile(STORED_PATH)
      return directory.readFile(STORED_PATH)
    },
    expected: undefined,
  },
  {
    operation: 'removeTree',
    run: async (directory: DirectoryPort) => {
      await directory.removeTree('a')
      return directory.list('')
    },
    expected: [],
  },
]
