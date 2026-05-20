'use client'

import { useCallback } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'

type Props = {
  content: string
  onChange: (html: string) => void
  placeholder?: string
}

export default function RichTextEditor({ content, onChange, placeholder = 'Escribí el proceso acá...' }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Image.configure({ HTMLAttributes: { class: 'rounded-lg max-w-full' } }),
    ],
    content,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: 'rich-content outline-none min-h-[240px] px-5 py-4 text-sm',
        'data-placeholder': placeholder,
      },
    },
  })

  const handleAddImage = useCallback(async () => {
    if (!editor) return
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      if (!res.ok) return
      const { url } = (await res.json()) as { url: string }
      editor.chain().focus().setImage({ src: url }).run()
    }
    input.click()
  }, [editor])

  if (!editor) return null

  const btn = (active: boolean) =>
    `px-2 py-1 text-xs rounded transition-colors ${
      active
        ? 'bg-stone-200 text-stone-800 font-medium'
        : 'text-stone-500 hover:text-stone-700 hover:bg-stone-100'
    }`

  return (
    <div className="border border-stone-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-amber-400 focus-within:border-amber-400">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-stone-50 border-b border-stone-200">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btn(editor.isActive('bold'))}
          title="Negrita"
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btn(editor.isActive('italic'))}
          title="Cursiva"
        >
          <em>I</em>
        </button>

        <div className="w-px h-4 bg-stone-200 mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btn(editor.isActive('heading', { level: 2 }))}
          title="Título de sección"
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btn(editor.isActive('heading', { level: 3 }))}
          title="Subtítulo"
        >
          H3
        </button>

        <div className="w-px h-4 bg-stone-200 mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btn(editor.isActive('bulletList'))}
          title="Lista sin orden"
        >
          • Lista
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btn(editor.isActive('orderedList'))}
          title="Lista numerada"
        >
          1. Lista
        </button>

        <div className="w-px h-4 bg-stone-200 mx-1" />

        <button
          type="button"
          onClick={handleAddImage}
          className={btn(false)}
          title="Insertar foto"
        >
          + Foto
        </button>

        <div className="flex-1" />

        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className="px-2 py-1 text-xs text-stone-400 hover:text-stone-600 disabled:opacity-30"
            title="Deshacer"
          >
            ↩
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className="px-2 py-1 text-xs text-stone-400 hover:text-stone-600 disabled:opacity-30"
            title="Rehacer"
          >
            ↪
          </button>
        </div>
      </div>

      <EditorContent editor={editor} />
    </div>
  )
}
