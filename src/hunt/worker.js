// Classic worker inside an opaque sandbox. All Pyodide assets arrive in memory.
// The surrounding frame's CSP blocks network requests independently of fetch.
self.onmessage = async ({ data: { assets, files, main }, ports: [port] }) => {
  try {
    self.fetch = async url => {
      const file = String(url).split('/').pop()
      if (!assets[file]) throw new Error('Offline')
      return new Response(assets[file], {
        headers: { 'Content-Type': file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' }
      })
    }
    const py = await loadPyodide({ indexURL: 'https://offline.invalid/', jsglobals: {} })
    for (const [file, source] of Object.entries(files)) py.FS.writeFile(file, source)
    py.runPython(main)
    port.onmessage = ({ data }) => {
      try {
        py.globals.set('payload', data)
        port.postMessage(py.runPython('json.dumps(handle(json.loads(payload)))'))
      } catch (error) {
        port.postMessage(JSON.stringify({ error: String(error).slice(-500) }))
      }
    }
    port.postMessage('{}')
  } catch (error) {
    port.postMessage(JSON.stringify({ error: String(error) }))
  }
}
