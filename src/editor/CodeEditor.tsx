import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { vscodeDarkInit } from '@uiw/codemirror-theme-vscode'
import { tags } from '@lezer/highlight'
import { EditorView } from '@codemirror/view'

const theme = vscodeDarkInit({
  settings: {
    background: '#0e131f', foreground: '#e1e9fa', selection: '#285583',
    gutterBackground: '#0e131f', gutterForeground: '#7988a4', lineHighlight: '#171f30',
    fontFamily: 'var(--mono)', caret: '#5cf2c6'
  },
  styles: [
    { tag: [tags.keyword, tags.controlKeyword], color: '#d6a0ff' },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#77dacf' },
    { tag: [tags.variableName, tags.name], color: '#a6cdff' },
    { tag: [tags.comment, tags.meta], color: '#90a1b9', fontStyle: 'italic' },
    { tag: [tags.number, tags.string], color: '#ffd384' }
  ]
})
const extensions = [python(), EditorView.lineWrapping, EditorView.contentAttributes.of({ 'aria-label': 'Pythonkod' })]

interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  readOnly: boolean
}

export function CodeEditor({ value, onChange, readOnly }: CodeEditorProps) {
  return (
    <div className="code-editor">
      <CodeMirror
        value={value}
        height="100%"
        theme={theme}
        extensions={extensions}
        readOnly={readOnly}
        basicSetup={{ tabSize: 4, indentOnInput: true }}
        onChange={onChange}
      />
    </div>
  )
}
