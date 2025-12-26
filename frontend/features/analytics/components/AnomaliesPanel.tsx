'use client'

import { motion } from 'framer-motion'
import { FaExclamationTriangle, FaCheck, FaServer, FaHdd, FaBolt, FaCodeBranch } from 'react-icons/fa'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { useAnomalies, useResolveAnomaly } from '../queries'
import type { AnomalyType, AnomalySeverity } from '@/types/api'

const SEVERITY_COLORS: Record<AnomalySeverity, string> = {
  low: 'text-blue-400 bg-blue-400/10',
  medium: 'text-amber-400 bg-amber-400/10',
  high: 'text-orange-400 bg-orange-400/10',
  critical: 'text-red-400 bg-red-400/10',
}

const TYPE_ICONS: Record<AnomalyType, React.ReactNode> = {
  mass_offline: <FaServer className="w-3 h-3" />,
  performance_degradation: <FaBolt className="w-3 h-3" />,
  storage_anomaly: <FaHdd className="w-3 h-3" />,
  version_rollback: <FaCodeBranch className="w-3 h-3" />,
}

export function AnomaliesPanel() {
  const { data, isLoading } = useAnomalies({ limit: 10 })
  const resolveAnomaly = useResolveAnomaly()

  const activeAnomalies = data?.anomalies.filter((a) => a.isActive) || []

  const handleResolve = (id: string) => {
    resolveAnomaly.mutate(id)
  }

  return (
    <GlassCard className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-white">Anomalies</h3>
          <p className="text-xs text-white/40 mt-0.5">
            {data?.stats.active || 0} active of {data?.stats.total || 0} total
          </p>
        </div>
        {activeAnomalies.length > 0 && (
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-red-400/10 text-red-400 text-xs">
            <FaExclamationTriangle className="w-3 h-3" />
            {activeAnomalies.length} Active
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 skeleton rounded-lg" />
          ))}
        </div>
      ) : activeAnomalies.length === 0 ? (
        <div className="text-center py-8">
          <FaCheck className="w-8 h-8 text-emerald-400/50 mx-auto mb-2" />
          <p className="text-sm text-white/50">No active anomalies</p>
          <p className="text-xs text-white/30 mt-1">Network is operating normally</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[300px] overflow-y-auto glass-scrollbar">
          {activeAnomalies.map((anomaly, index) => (
            <motion.div
              key={anomaly.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: index * 0.05 }}
              className="p-3 rounded-lg bg-white/[0.03] border border-white/5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  <div className={`p-1.5 rounded ${SEVERITY_COLORS[anomaly.severity]}`}>
                    {TYPE_ICONS[anomaly.type]}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-white/90 truncate">{anomaly.description}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${SEVERITY_COLORS[anomaly.severity]}`}>
                        {anomaly.severity.toUpperCase()}
                      </span>
                      <span className="text-[10px] text-white/40">
                        {new Date(anomaly.detectedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleResolve(anomaly.id)}
                  disabled={resolveAnomaly.isPending}
                  className="text-xs text-white/50 hover:text-white/80 transition-colors shrink-0"
                >
                  Resolve
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {data?.stats && (
        <div className="mt-4 pt-3 border-t border-white/5 grid grid-cols-4 gap-2">
          <div className="text-center">
            <div className="text-lg font-semibold text-white tabular-nums">
              {data.stats.bySeverity?.low || 0}
            </div>
            <div className="text-[10px] text-blue-400">Low</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-white tabular-nums">
              {data.stats.bySeverity?.medium || 0}
            </div>
            <div className="text-[10px] text-amber-400">Medium</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-white tabular-nums">
              {data.stats.bySeverity?.high || 0}
            </div>
            <div className="text-[10px] text-orange-400">High</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-white tabular-nums">
              {data.stats.bySeverity?.critical || 0}
            </div>
            <div className="text-[10px] text-red-400">Critical</div>
          </div>
        </div>
      )}
    </GlassCard>
  )
}

