'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaTimes } from 'react-icons/fa'
import type { CreateAlertRequest, AlertMetricType, AlertCondition } from '@/types/api'

interface CreateAlertModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: CreateAlertRequest) => void
  isLoading?: boolean
}

export function CreateAlertModal({
  isOpen,
  onClose,
  onSubmit,
  isLoading,
}: CreateAlertModalProps) {
  const [formData, setFormData] = useState<CreateAlertRequest>({
    name: '',
    description: '',
    metricType: 'cpu_usage',
    condition: 'gt',
    threshold: 80,
    thresholdText: null,
    pnodeId: null,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative z-10 w-full max-w-2xl"
        >
          <GlassCard variant="strong" className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">Create Alert</h2>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors"
              >
                <FaTimes className="w-5 h-5 text-white" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Alert Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 glass-dark rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                  placeholder="High CPU Usage"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full px-4 py-2 glass-dark rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                  placeholder="Optional description"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">
                    Metric Type
                  </label>
                  <select
                    value={formData.metricType}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        metricType: e.target.value as AlertMetricType,
                      })
                    }
                    className="w-full px-4 py-2 glass-dark rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                  >
                    <option value="cpu_usage">CPU Usage</option>
                    <option value="memory_usage">Memory Usage</option>
                    <option value="disk_usage">Disk Usage</option>
                    <option value="peers_count">Peers Count</option>
                    <option value="status">Status</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">
                    Condition
                  </label>
                  <select
                    value={formData.condition}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        condition: e.target.value as AlertCondition,
                      })
                    }
                    className="w-full px-4 py-2 glass-dark rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                  >
                    <option value="gt">Greater Than (&gt;)</option>
                    <option value="lt">Less Than (&lt;)</option>
                    <option value="eq">Equal (=)</option>
                    <option value="neq">Not Equal (≠)</option>
                  </select>
                </div>
              </div>

              {formData.metricType !== 'status' ? (
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">
                    Threshold
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.threshold || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        threshold: parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-4 py-2 glass-dark rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                    placeholder="80"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">
                    Status Value
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.thresholdText || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        thresholdText: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2 glass-dark rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                    placeholder="offline"
                  />
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={onClose}
                  className="flex-1 px-4 py-2 glass-dark rounded-lg text-white hover:bg-white/10 transition-colors"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  disabled={isLoading}
                  className="flex-1 px-4 py-2 glass-strong rounded-lg text-white hover:bg-white/20 transition-colors disabled:opacity-50"
                >
                  {isLoading ? 'Creating...' : 'Create Alert'}
                </motion.button>
              </div>
            </form>
          </GlassCard>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}


