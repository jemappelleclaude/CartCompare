interface Props {
  pincode: string
  onChange: (v: string) => void
}

export function PincodeBar({ pincode, onChange }: Props) {
  return (
    <div className="flex items-center gap-2 bg-gray-800 rounded-xl px-3 py-2 mb-3">
      <span className="text-gray-400 text-sm">📍</span>
      <span className="text-gray-400 text-sm">Pincode</span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={6}
        value={pincode}
        onChange={e => onChange(e.target.value.replace(/\D/g, ''))}
        className="ml-auto bg-transparent text-right text-sm font-mono text-emerald-400 outline-none w-20"
      />
    </div>
  )
}
