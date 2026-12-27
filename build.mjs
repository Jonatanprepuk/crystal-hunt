import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// Keep the downloadable game self-contained, including Pyodide and the Python files.
const { output } = await build({
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    rollupOptions: {
      input: 'src/main.tsx',
      output: { format: 'iife', inlineDynamicImports: true }
    }
  }
})
const js = output.find(asset => asset.type === 'chunk')
const css = output.find(asset => asset.fileName.endsWith('.css'))
if (!js || !css || output.length !== 2) throw Error('Expected only inline JS and CSS')

const html = (await readFile('index.html', 'utf8'))
  .replace('</head>', () => '<style>' + css.source + '</style></head>')
  .replace('<script type="module" src="/src/main.tsx"></script>', () =>
    '<script>' + js.code.replace(/<\/script/gi, '<\\/script') + '</script>')
await writeFile('crystal-hunt.html', html)
