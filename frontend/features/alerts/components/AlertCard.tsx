'use client'

import { motion } from 'framer-motion'
import { Alert } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaBell, FaToggleOn, FaToggleOff, FaTrash, FaEdit } from 'react-icons/fa'

interface AlertCardProps {
  alert: Alert
  onToggle?: () => void
  onDelete?: () => void
  onEdit?: () => void
  delay?: number
}

export function AlertCard({
  alert,
  onToggle,
  onDelete,
  onEdit,
  delay = 0,
}: AlertCardProps) {
  const getMetricColor = (metric: string) => {
    switch (metric) {
      case 'cpu_usage':
        return 'text-blue-400'
      case 'memory_usage':
        return 'text-green-400'
      case 'disk_usage':
        return 'text-yellow-400'
      case 'peers_count':
        return 'text-purple-400'
      case 'status':
        return 'text-red-400'
      default:
        return 'text-white/60'
    }
  }

  const getConditionSymbol = (condition: string) => {
    switch (condition) {
      case 'gt':
        return '>'
      case 'lt':
        return '<'
      case 'eq':
        return '='
      case 'neq':
        return '≠'
      default:
        return condition
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
    >
      <GlassCard className={`${!alert.isActive ? 'opacity-60' : ''}`}>
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-white/10">
              <FaBell className="w-6 h-6 text-white/80" />
            </div>
            <div>
              <h3 className="font-bold text-white text-lg">{alert.name}</h3>
              {alert.description && (
                <p className="text-sm text-white/60 mt-1">{alert.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {alert.isActive ? (
              <FaToggleOn className="w-6 h-6 text-green-400" />
            ) : (
              <FaToggleOff className="w-6 h-6 text-gray-400" />
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/50">Metric</span>
            <span className={`text-sm font-medium ${getMetricColor(alert.metricType)}`}>
              {alert.metricType.replace('_', ' ').toUpperCase()}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/50">Condition</span>
            <span className="text-sm font-medium text-white">
              {getConditionSymbol(alert.condition)}
              {alert.threshold !== null && ` ${alert.threshold}`}
              {alert.thresholdText && ` ${alert.thresholdText}`}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/50">Triggered</span>
            <span className="text-sm font-medium text-white">
              {alert.triggerCount} times
            </span>
          </div>
          {alert.lastTriggeredAt && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/50">Last Triggered</span>
              <span className="text-sm text-white/60">
                {new Date(alert.lastTriggeredAt).toLocaleString()}
              </span>
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-4 pt-4 border-t border-white/10">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onToggle}
            className="flex-1 glass-dark px-3 py-2 rounded-lg text-sm text-white hover:bg-white/10 transition-colors"
          >
            {alert.isActive ? 'Deactivate' : 'Activate'}
          </motion.button>
          {onEdit && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onEdit}
              className="glass-dark px-3 py-2 rounded-lg text-white hover:bg-white/10 transition-colors"
            >
              <FaEdit className="w-4 h-4" />
            </motion.button>
          )}
          {onDelete && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onDelete}
              className="glass-dark px-3 py-2 rounded-lg text-red-400 hover:bg-red-400/10 transition-colors"
            >
              <FaTrash className="w-4 h-4" />
            </motion.button>
          )}
        </div>
      </GlassCard>
    </motion.div>
  )
}


