'use client'

import { motion } from 'framer-motion'
import {
  FaServer,
  FaHdd,
  FaHeartbeat,
  FaGlobe,
  FaExclamationTriangle,
  FaNetworkWired,
} from 'react-icons/fa'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { useNetworkOverview } from '../queries'

export function NetworkOverviewCard() {
  const { data, isLoading } = useNetworkOverview()

  const statCards = data
    ? [
        {
          icon: <FaServer className="w-4 h-4" />,
          label: 'Nodes Online',
          value: `${data.nodes.online}/${data.nodes.total}`,
          sub: `${((data.nodes.online / data.nodes.total) * 100).toFixed(1)}% uptime`,
          color: 'text-emerald-400',
          bgColor: 'bg-emerald-400/10',
        },
        {
          icon: <FaHdd className="w-4 h-4" />,
          label: 'Storage Used',
          value: `${(data.storage.usedGB / 1000).toFixed(1)} TB`,
          sub: `of ${(data.storage.totalGB / 1000).toFixed(1)} TB (${data.storage.usagePercent}%)`,
          color: 'text-purple-400',
          bgColor: 'bg-purple-400/10',
        },
        {
          icon: <FaHeartbeat className="w-4 h-4" />,
          label: 'Health Score',
          value: data.health.avgScore.toString(),
          sub: `${data.health.avgUptime.toFixed(1)}% avg uptime`,
          color: 'text-blue-400',
          bgColor: 'bg-blue-400/10',
        },
        {
          icon: <FaGlobe className="w-4 h-4" />,
          label: 'Top Region',
          value: data.topCountries[0]?.country || 'N/A',
          sub: `${data.topCountries[0]?.count || 0} nodes`,
          color: 'text-amber-400',
          bgColor: 'bg-amber-400/10',
        },
      ]
    : []

  return (
    <GlassCard className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-white">Network Overview</h3>
          <p className="text-xs text-white/40 mt-0.5">
            Last updated:{' '}
            {data?.lastUpdated
              ? new Date(data.lastUpdated).toLocaleString()
              : 'Loading...'}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 skeleton rounded-lg" />
          ))}
        </div>
      ) : (
        <>
          {/* Main Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {statCards.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: index * 0.05 }}
                className="p-3 rounded-xl bg-white/[0.03] border border-white/5"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`p-1.5 rounded-lg ${stat.bgColor} ${stat.color}`}>
                    {stat.icon}
                  </div>
                  <span className="text-xs text-white/50">{stat.label}</span>
                </div>
                <div className="text-lg font-semibold text-white truncate">
                  {stat.value}
                </div>
                <div className="text-[10px] text-white/40 truncate">{stat.sub}</div>
              </motion.div>
            ))}
          </div>

          {/* Bottom Row: Connection Health & Anomalies Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Connection Health Summary */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.2 }}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/5"
            >
              <div className="flex items-center gap-2 mb-2">
                <FaNetworkWired className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-xs text-white/60">Connection Health</span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-lg font-semibold text-white tabular-nums">
                    {data?.connectionHealth.pool.healthyHosts || 0}
                  </span>
                  <span className="text-sm text-white/40">
                    /{data?.connectionHealth.pool.totalHosts || 0} hosts
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-white/50">{data?.connectionHealth.circuits.closed || 0}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-white/50">{data?.connectionHealth.circuits.halfOpen || 0}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-red-400" />
                    <span className="text-white/50">{data?.connectionHealth.circuits.open || 0}</span>
                  </div>
                </div>
              </div>
              <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${
                      data?.connectionHealth.pool.totalHosts
                        ? (data.connectionHealth.pool.healthyHosts /
                            data.connectionHealth.pool.totalHosts) *
                          100
                        : 0
                    }%`,
                  }}
                  transition={{ duration: 0.5 }}
                  className="h-full bg-gradient-to-r from-cyan-400 to-blue-400 rounded-full"
                />
              </div>
            </motion.div>

            {/* Recent Anomalies Summary */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.25 }}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/5"
            >
              <div className="flex items-center gap-2 mb-2">
                <FaExclamationTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-xs text-white/60">Recent Anomalies</span>
              </div>
              {data?.recentAnomalies && data.recentAnomalies.length > 0 ? (
                <div className="space-y-1.5">
                  {data.recentAnomalies.slice(0, 2).map((anomaly) => (
                    <div
                      key={anomaly.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-white/70 truncate max-w-[180px]">
                        {anomaly.description}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          anomaly.severity === 'critical'
                            ? 'text-red-400 bg-red-400/10'
                            : anomaly.severity === 'high'
                              ? 'text-orange-400 bg-orange-400/10'
                              : 'text-amber-400 bg-amber-400/10'
                        }`}
                      >
                        {anomaly.severity}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-white/40 flex items-center gap-2">
                  <span className="text-emerald-400">✓</span>
                  No active anomalies
                </div>
              )}
            </motion.div>
          </div>
        </>
      )}
    </GlassCard>
  )
}

