/**
 * Utility functions
 * Place your utility functions here
 */

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString()
}

export function formatDateTime(date: Date | string): string {
  return new Date(date).toLocaleString()
}

