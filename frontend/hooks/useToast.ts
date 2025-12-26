/**
 * Custom hook for toast notifications
 * Wrapper around react-hot-toast for consistent usage
 */

import toast from 'react-hot-toast'

export function useToast() {
  return {
    success: (message: string) => toast.success(message),
    error: (message: string) => toast.error(message),
    loading: (message: string) => toast.loading(message),
    promise: <T,>(
      promise: Promise<T>,
      messages: {
        loading: string
        success: string
        error: string
      }
    ) => toast.promise(promise, messages),
    dismiss: (toastId?: string) => toast.dismiss(toastId),
  }
}

