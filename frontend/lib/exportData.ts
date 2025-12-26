/**
 * Export utilities for pNodes data
 */

import type { RawPNode, FormattedPNode } from './prpc'

/**
 * Export pNodes data to CSV format and trigger download
 */
export function exportToCSV(nodes: (RawPNode | FormattedPNode)[]): void {
  const headers = [
    'Address',
    'Version',
    'Pubkey',
    'Storage Committed (GB)',
    'Storage Used (GB)',
    'Uptime (days)',
    'Is Public',
    'RPC Port',
  ]

  const getUptime = (n: RawPNode | FormattedPNode) => 
    'uptime' in n ? (n as RawPNode).uptime : (n as FormattedPNode).uptime_seconds

  const rows = nodes.map((node) => [
    node.address || 'N/A',
    node.version || 'N/A',
    node.pubkey,
    ((node.storage_committed || 0) / 1e9).toFixed(2),
    ((node.storage_used || 0) / 1e9).toFixed(2),
    ((getUptime(node) || 0) / 86400).toFixed(1),
    node.is_public ? 'Yes' : 'No',
    node.rpc_port?.toString() || 'N/A',
  ])

  const csvContent = [
    headers.join(','),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
  ].join('\n')

  downloadFile(csvContent, 'xandeum-pnodes.csv', 'text/csv')
}

/**
 * Export pNodes data to JSON format and trigger download
 */
export function exportToJSON(nodes: (RawPNode | FormattedPNode)[]): void {
  const jsonContent = JSON.stringify(nodes, null, 2)
  downloadFile(jsonContent, 'xandeum-pnodes.json', 'application/json')
}

/**
 * Trigger file download in browser
 */
function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
