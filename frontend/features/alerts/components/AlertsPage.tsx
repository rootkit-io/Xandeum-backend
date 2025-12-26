'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  useAlerts,
  useAlertNotifications,
  useCreateAlert,
  useToggleAlert,
  useDeleteAlert,
  useMarkNotificationsRead,
  useCheckAlerts,
} from '../queries'
import { AlertCard } from './AlertCard'
import { AlertNotifications } from './AlertNotifications'
import { CreateAlertModal } from './CreateAlertModal'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaPlus, FaBell, FaSync } from 'react-icons/fa'
import type { CreateAlertRequest } from '@/types/api'

export function AlertsPage() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [activeOnly, setActiveOnly] = useState(false)

  const { data: alertsData, isLoading: alertsLoading } = useAlerts({
    activeOnly,
  })
  const { data: notificationsData, isLoading: notificationsLoading } =
    useAlertNotifications({ unreadOnly: false, limit: 50 })

  const createMutation = useCreateAlert()
  const toggleMutation = useToggleAlert()
  const deleteMutation = useDeleteAlert()
  const markReadMutation = useMarkNotificationsRead()
  const checkMutation = useCheckAlerts()

  const handleCreate = (data: CreateAlertRequest) => {
    createMutation.mutate(data, {
      onSuccess: () => {
        setShowCreateModal(false)
      },
    })
  }

  const handleToggle = (id: string) => {
    toggleMutation.mutate(id)
  }

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this alert?')) {
      deleteMutation.mutate(id)
    }
  }

  const handleMarkRead = (ids: string[]) => {
    markReadMutation.mutate({ notificationIds: ids })
  }

  const handleCheck = () => {
    checkMutation.mutate()
  }

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-4xl font-bold text-white mb-2">Alerts</h1>
          <p className="text-white/60">Monitor and manage network alerts</p>
        </div>
        <div className="flex gap-3">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCheck}
            disabled={checkMutation.isPending}
            className="glass px-4 py-2 rounded-xl flex items-center gap-2 text-white hover:bg-white/20 transition-colors disabled:opacity-50"
          >
            <FaSync
              className={`w-5 h-5 ${checkMutation.isPending ? 'animate-spin' : ''}`}
            />
            Check Alerts
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowCreateModal(true)}
            className="glass-strong px-6 py-3 rounded-xl flex items-center gap-2 text-white hover:bg-white/20 transition-colors"
          >
            <FaPlus className="w-5 h-5" />
            Create Alert
          </motion.button>
        </div>
      </motion.div>

      {/* Notifications */}
      {notificationsData && (
        <AlertNotifications
          notifications={notificationsData.notifications}
          unreadCount={notificationsData.unreadCount}
          onMarkRead={handleMarkRead}
          isLoading={notificationsLoading}
        />
      )}

      {/* Filters */}
      <GlassCard>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="text-white">Active only</span>
          </label>
        </div>
      </GlassCard>

      {/* Alerts Grid */}
      {alertsData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {alertsData.alerts.map((alert, index) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onToggle={() => handleToggle(alert.id)}
              onDelete={() => handleDelete(alert.id)}
              delay={index * 0.05}
            />
          ))}
        </div>
      )}

      {alertsData && alertsData.alerts.length === 0 && (
        <GlassCard>
          <div className="text-center py-12">
            <FaBell className="w-12 h-12 text-white/30 mx-auto mb-4" />
            <p className="text-white/60">No alerts found</p>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowCreateModal(true)}
              className="mt-4 glass-strong px-6 py-3 rounded-xl text-white hover:bg-white/20 transition-colors"
            >
              Create Your First Alert
            </motion.button>
          </div>
        </GlassCard>
      )}

      {/* Create Modal */}
      <CreateAlertModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreate}
        isLoading={createMutation.isPending}
      />
    </div>
  )
}


