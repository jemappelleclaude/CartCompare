import { useState, useRef } from 'react'
import { X } from 'lucide-react'

interface Props {
  items: string[]
  onChange: (items: string[]) => void
}

export function ItemInput({ items, onChange }: Props) {
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function add() {
    const trimmed = draft.trim()
    if (!trimmed || items.includes(trimmed)) return
    onChange([...items, trimmed])
    setDraft('')
    inputRef.current?.focus()
  }

  function remove(item: string) {
    onChange(items.filter(i => i !== item))
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') add() }}
          placeholder="milk, bread, onions 1kg…"
          className="flex-1 bg-gray-800 rounded-xl px-3 py-2.5 text-sm outline-none placeholder-gray-500 focus:ring-1 focus:ring-emerald-500"
        />
        <button
          onClick={add}
          disabled={!draft.trim()}
          className="px-4 py-2.5 rounded-xl bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-sm font-medium transition-colors"
        >
          Add
        </button>
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {items.map(item => (
            <span
              key={item}
              className="flex items-center gap-1 bg-gray-700 rounded-full px-3 py-1 text-sm"
            >
              {item}
              <button
                onClick={() => remove(item)}
                className="text-gray-400 hover:text-white ml-1"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
