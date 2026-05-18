import { PLATFORM_META, PLATFORMS } from '../types'
import type { CompareResponse } from '../types'

interface Props {
  results: CompareResponse
}

export function WinnerBanner({ results }: Props) {
  const { cheapest, totals } = results
  if (!cheapest) return null

  const winner = PLATFORM_META[cheapest]
  const validTotals = PLATFORMS.filter(p => totals[p] !== null)
  if (validTotals.length < 2) return null

  const sortedByPrice = [...validTotals].sort((a, b) => (totals[a] ?? 0) - (totals[b] ?? 0))
  const secondCheapest = sortedByPrice[1]
  const saving = secondCheapest ? (totals[secondCheapest] ?? 0) - (totals[cheapest] ?? 0) : 0

  return (
    <div className="mt-4 rounded-xl p-4 bg-emerald-900/40 border border-emerald-700">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-emerald-400 font-semibold text-base">
            {winner.label} is cheapest
          </p>
          {saving > 0 && (
            <p className="text-gray-400 text-sm mt-0.5">
              ₹{saving} cheaper than next best
            </p>
          )}
        </div>
        <a
          href={winner.url}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-900 font-semibold text-sm transition-colors"
        >
          Open app →
        </a>
      </div>
    </div>
  )
}
