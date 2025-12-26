'use client'

import { useState } from 'react'
import { exportToCSV, exportToJSON } from '@/lib/exportData'
import type { RawPNode, FormattedPNode } from '@/lib/prpc'

interface ExportButtonProps {
  nodes: (RawPNode | FormattedPNode)[]
  className?: string
}

export function ExportButton({ nodes, className = '' }: ExportButtonProps) {
  const [isOpen, setIsOpen] = useState(false)

  const handleExport = (format: 'csv' | 'json') => {
    if (format === 'csv') {
      exportToCSV(nodes)
    } else {
      exportToJSON(nodes)
    }
    setIsOpen(false)
  }

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        Export
        <svg
          className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown */}
          <div className="absolute right-0 z-20 mt-2 w-48 rounded-md border border-border bg-background shadow-lg">
            <div className="py-1">
              <button
                onClick={() => handleExport('csv')}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-muted"
              >
                <span className="text-green-500">📊</span>
                Export as CSV
              </button>
              <button
                onClick={() => handleExport('json')}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-muted"
              >
                <span className="text-blue-500">📄</span>
                Export as JSON
              </button>
            </div>
            <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              {nodes.length} nodes
            </div>
          </div>
        </>
      )}
    </div>
  )
}
