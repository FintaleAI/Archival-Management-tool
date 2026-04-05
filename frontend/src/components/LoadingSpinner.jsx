import React from 'react'

export default function LoadingSpinner({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <div className="relative">
        <div className="w-16 h-16 border-4 border-blue-200 rounded-full animate-spin border-t-blue-600"></div>
      </div>
      <p className="mt-4 text-gray-500 text-sm font-medium">{message}</p>
    </div>
  )
}
