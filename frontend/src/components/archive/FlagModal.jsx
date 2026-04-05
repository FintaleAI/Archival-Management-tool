import React, { useState } from 'react'
import { archiveAPI } from '../../services/api'
import { AlertTriangle, Flag } from 'lucide-react'
import toast from 'react-hot-toast'

/**
 * Modal body for flagging an archive log entry for supervisor review.
 * Props:
 *   record    {object}   the archive log row
 *   onClose   {function} close the modal without action
 *   onSuccess {function} called after successful flag submission
 */
export default function FlagModal({ record, onClose, onSuccess }) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!reason.trim()) { toast.error('Please provide a reason'); return }
    setSubmitting(true)
    try {
      await archiveAPI.flagReview({ master_record_id: record.master_record_id, remarks: reason.trim() })
      toast.success('Record marked as pending review')
      onSuccess()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to flag record')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-xl p-3">
        <AlertTriangle size={16} className="text-orange-500 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-orange-800">Mark for Review</p>
          <p className="text-xs text-orange-600 mt-0.5">
            This will flag the record as "Pending Review". The archive entry remains immutable.
          </p>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Reason <span className="text-red-500">*</span>
        </label>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="Explain why this archived record needs review..."
          rows={3}
          className="input-field resize-none"
          autoFocus
        />
      </div>

      <div className="flex gap-3">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-lg transition-colors flex-1"
        >
          {submitting
            ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <Flag size={15} />}
          Mark for Review
        </button>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
      </div>
    </div>
  )
}
