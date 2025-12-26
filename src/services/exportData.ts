import type { PNode } from '../db/schema.js';

/**
 * Format bytes to human readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Format uptime seconds to human readable string
 */
function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

/**
 * Export pNodes data to CSV format
 */
export function exportToCSV(nodes: PNode[]): string {
  const headers = [
    'Pubkey',
    'Address',
    'Version',
    'Country',
    'City',
    'Storage Committed',
    'Storage Used',
    'Storage %',
    'Uptime',
    'Is Public',
    'RPC Port',
    'First Observed',
    'Last Observed',
    'Observation Count',
  ];

  const rows = nodes.map(node => [
    node.pubkey,
    node.address || 'N/A',
    node.version || 'N/A',
    node.country || 'N/A',
    node.city || 'N/A',
    node.storageCommitted ? formatBytes(node.storageCommitted) : 'N/A',
    node.storageUsed ? formatBytes(node.storageUsed) : 'N/A',
    node.storageUsagePercent ? `${node.storageUsagePercent.toFixed(1)}%` : 'N/A',
    node.uptimeSeconds ? formatUptime(node.uptimeSeconds) : 'N/A',
    node.isPublic ? 'Yes' : 'No',
    node.rpcPort?.toString() || 'N/A',
    node.firstObservedAt?.toISOString() || 'N/A',
    node.lastObservedAt?.toISOString() || 'N/A',
    node.observationCount?.toString() || '0',
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(',')),
  ].join('\n');

  return csvContent;
}

/**
 * Export pNodes data to JSON format
 */
export function exportToJSON(nodes: PNode[]): string {
  const exportData = nodes.map(node => ({
    pubkey: node.pubkey,
    address: node.address,
    version: node.version,
    country: node.country,
    city: node.city,
    latitude: node.latitude,
    longitude: node.longitude,
    storage_committed: node.storageCommitted,
    storage_used: node.storageUsed,
    storage_usage_percent: node.storageUsagePercent,
    uptime_seconds: node.uptimeSeconds,
    is_public: node.isPublic,
    rpc_port: node.rpcPort,
    first_observed_at: node.firstObservedAt?.toISOString(),
    last_observed_at: node.lastObservedAt?.toISOString(),
    observation_count: node.observationCount,
  }));

  return JSON.stringify(exportData, null, 2);
}

/**
 * Get export filename with timestamp
 */
export function getExportFilename(format: 'csv' | 'json'): string {
  const timestamp = new Date().toISOString().split('T')[0];
  return `xandeum-pnodes-${timestamp}.${format}`;
}
