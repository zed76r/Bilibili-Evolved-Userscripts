import { buildByEntry } from './config'

export default buildByEntry({
  src: './registry/lib/components/',
  type: 'component',
  entry: './registry/lib/components/video/download/index.ts',
})
