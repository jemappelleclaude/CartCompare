import { PLATFORM_META, PLATFORMS } from '../types'
import type { CompareResponse } from '../types'

interface Props {
  results: CompareResponse
}

export function ResultsGrid({ results }: Props) {
  const { results: items, totals, cheapest } = results

  // Only show platforms that returned at least one result
  const activePlatforms = PLATFORMS.filter(p =>
    items.some(item => item.platforms[p] !== null)
  )

  return (
    <div className="mt-4 overflow-x-auto -mx-4 px-4">
      <table className="w-full min-w-[480px] text-sm border-collapse">
        <thead>
          <tr>
            <th className="text-left text-gray-400 py-2 pr-3 font-medium w-28">Item</th>
            {activePlatforms.map(p => (
              <th key={p} className="text-center py-2 px-1 font-medium" style={{ color: PLATFORM_META[p].color }}>
                {PLATFORM_META[p].label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {items.map(item => {
            const rowMin = Math.min(
              ...activePlatforms
                .map(p => item.platforms[p]?.price)
                .filter((v): v is number => v !== undefined && v !== null)
            )

            return (
              <tr key={item.query} className="border-t border-gray-700/60">
                <td className="py-2 pr-3 text-gray-300 font-medium">{item.query}</td>
                {activePlatforms.map(p => {
                  const r = item.platforms[p]
                  const isMin = r?.price === rowMin
                  return (
                    <td key={p} className="py-2 px-1 text-center">
                      {r ? (
                        <div>
                          <span className={`font-semibold ${isMin ? 'text-emerald-400' : 'text-white'}`}>
                            ₹{r.price}
                          </span>
                          {r.qty && (
                            <div className="text-gray-500 text-xs leading-tight">{r.qty}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>

        <tfoot>
          <tr className="border-t-2 border-gray-600">
            <td className="py-2 pr-3 text-gray-400 font-semibold">Total</td>
            {activePlatforms.map(p => {
              const total = totals[p]
              const isWinner = p === cheapest
              return (
                <td key={p} className="py-2 px-1 text-center">
                  {total !== null ? (
                    <span className={`font-bold text-base ${isWinner ? 'text-emerald-400' : 'text-white'}`}>
                      ₹{total}
                    </span>
                  ) : (
                    <span className="text-gray-600">—</span>
                  )}
                </td>
              )
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
