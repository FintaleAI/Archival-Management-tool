import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Reusable pagination bar.
 *
 * Props:
 *   page        {number}   current page (1-based)
 *   limit       {number}   items per page
 *   total       {number}   total item count
 *   onPageChange {function} called with the new page number
 */
export default function Pagination({ page, limit, total, onPageChange }) {
  const totalPages = Math.ceil(total / limit)
  if (totalPages <= 1) return null

  const start = (page - 1) * limit + 1
  const end   = Math.min(page * limit, total)

  // Show at most 7 page buttons; always include first, last, current ±2
  const getPageNumbers = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
    const pages = new Set([1, totalPages, page, page - 1, page + 1, page - 2, page + 2])
    return [...pages].filter(p => p >= 1 && p <= totalPages).sort((a, b) => a - b)
  }

  const pageNums = getPageNumbers()

  return (
    <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600 no-print">
      <p>
        Showing {start.toLocaleString()}–{end.toLocaleString()} of {total.toLocaleString()}
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>

        {pageNums.map((p, i) => {
          const prev = pageNums[i - 1]
          return (
            <React.Fragment key={p}>
              {prev && p - prev > 1 && (
                <span className="px-1 text-gray-400">…</span>
              )}
              <button
                onClick={() => onPageChange(p)}
                className={`w-8 h-8 rounded text-sm ${
                  p === page ? 'bg-blue-600 text-white' : 'hover:bg-gray-100'
                }`}
                aria-label={`Page ${p}`}
                aria-current={p === page ? 'page' : undefined}
              >
                {p}
              </button>
            </React.Fragment>
          )
        })}

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}
