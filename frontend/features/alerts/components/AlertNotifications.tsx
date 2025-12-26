'use client'

import { motion } from 'framer-motion'
import { AlertNotification } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaBell, FaCheck } from 'react-icons/fa'

interface AlertNotificationsProps {
  notifications: AlertNotification[]
  unreadCount: number
  onMarkRead?: (ids: string[]) => void
  isLoading?: boolean
}

export function AlertNotifications({
  notifications,
  unreadCount,
  onMarkRead,
  isLoading,
}: AlertNotificationsProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  if (!notifications || notifications.length === 0) {
    return (
      <GlassCard>
        <div className="text-center py-12">
          <FaBell className="w-12 h-12 text-white/30 mx-auto mb-4" />
          <p className="text-white/60">No notifications</p>
        </div>
      </GlassCard>
    )
  }

  const unreadNotifications = notifications.filter((n) => !n.isRead)
  const hasUnread = unreadNotifications.length > 0

  return (
    <GlassCard>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-white">Notifications</h2>
          {unreadCount > 0 && (
            <span className="px-2 py-1 rounded-full bg-red-500 text-white text-xs font-bold">
              {unreadCount}
            </span>
          )}
        </div>
        {hasUnread && onMarkRead && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onMarkRead(unreadNotifications.map((n) => n.id))}
            className="glass-dark px-4 py-2 rounded-lg text-sm text-white hover:bg-white/10 transition-colors flex items-center gap-2"
          >
            <FaCheck className="w-4 h-4" />
            Mark all read
          </motion.button>
        )}
      </div>
      <div className="space-y-3 max-h-96 overflow-y-auto glass-scrollbar">
        {notifications.map((notification, index) => (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
            className={`p-4 rounded-lg transition-colors ${
              notification.isRead
                ? 'bg-white/5'
                : 'bg-red-500/20 border border-red-500/30'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-white font-medium mb-1">{notification.message}</p>
                <p className="text-sm text-white/60 font-mono">
                  {notification.pnode?.pubkey
                    ? `${notification.pnode.pubkey.slice(0, 8)}...${notification.pnode.pubkey.slice(-6)}`
                    : 'Unknown pNode'}
                </p>
                <p className="text-xs text-white/50 mt-1">
                  {new Date(notification.triggeredAt).toLocaleString()}
                </p>
              </div>
              {!notification.isRead && (
                <div className="w-2 h-2 rounded-full bg-red-500 ml-4"></div>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </GlassCard>
  )
}


