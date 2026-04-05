import React from 'react'
import { STATUS_LABELS, STATUS_COLORS } from '../constants'

/**
 * Renders a colored pill badge for a record status.
 * Status values: 'pending' | 'archived' | 'under_review'
 */
export default function StatusBadge({ status }) {
  const color = STATUS_COLORS[status] || 'bg-gray-100 text-gray-600'
  const label = STATUS_LABELS[status] || status || 'Pending'
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${color}`}>
      {label}
    </span>
  )
}
