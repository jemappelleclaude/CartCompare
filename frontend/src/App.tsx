import { useState, useEffect } from 'react'
import { PincodeBar } from './components/PincodeBar'
import { ItemInput } from './components/ItemInput'
import { ResultsGrid } from './components/ResultsGrid'
import { WinnerBanner } from './components/WinnerBanner'
import type { CompareResponse } from './types'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export default function App() {
  const [pincode, setPincode] = useState(() => localStorage.getItem('pincode') || '122003')
  const [items, setItems] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<CompareResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offline, setOffline] = useState(!navigator.onLine)

  useEffect(() => {
    localStorage.setItem('pincode', pincode)
  }, [pincode])

  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  async function handleCompare() {
    if (!items.length) return
    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`${API_URL}/api/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, pincode }),
      })
      if (!res.ok) throw new Error(`Server error ${res.status}`)
      const data: CompareResponse = await res.json()
      setResults(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col max-w-lg mx-auto px-4 pb-8">
      {offline && (
        <div className="bg-yellow-600 text-white text-sm text-center py-2 px-4 -mx-4">
          You're offline — showing cached results
        </div>
      )}

      <div className="pt-5 pb-3">
        <h1 className="text-2xl font-bold text-emerald-400 mb-1">Cart Compare</h1>
        <p className="text-gray-400 text-sm">Add items, compare prices across all 5 apps</p>
      </div>

      <PincodeBar pincode={pincode} onChange={setPincode} />

      <ItemInput items={items} onChange={setItems} />

      <button
        onClick={handleCompare}
        disabled={loading || !items.length}
        className="mt-4 w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-gray-900 transition-colors"
      >
        {loading ? 'Comparing…' : 'Compare Prices'}
      </button>

      {error && (
        <div className="mt-4 rounded-xl bg-red-900/50 border border-red-700 text-red-300 text-sm p-3">
          {error}
        </div>
      )}

      {results && !loading && (
        <>
          <WinnerBanner results={results} />
          <ResultsGrid results={results} />
        </>
      )}
    </div>
  )
}
