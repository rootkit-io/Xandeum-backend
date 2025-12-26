'use client'

import { motion } from 'framer-motion'
import { FaNetworkWired, FaSync, FaCheckCircle, FaTimesCircle } from 'react-icons/fa'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { useConnectionHealth, useResetConnectionHealth } from '../queries'
import type { CircuitState } from '@/types/api'

const STATE_STYLES: Record<CircuitState, { color: string; bg: string }> = {
  closed: { color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
  open: { color: 'text-red-400', bg: 'bg-red-400/10' },
  'half-open': { color: 'text-amber-400', bg: 'bg-amber-400/10' },
}

export function ConnectionHealth() {
  const { data, isLoading } = useConnectionHealth()
  const resetHealth = useResetConnectionHealth()

  const handleResetAll = () => {
    resetHealth.mutate({})
  }

  const handleResetHost = (host: string, port: number) => {
    resetHealth.mutate({ host, port })
  }

  const healthPercent = data?.pool.totalHosts
    ? (data.pool.healthyHosts / data.pool.totalHosts) * 100
    : 0

  return (
    <GlassCard className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FaNetworkWired className="w-4 h-4 text-white/50" />
          <div>
            <h3 className="text-base font-semibold text-white">Connection Health</h3>
            <p className="text-xs text-white/40 mt-0.5">Circuit breaker status</p>
          </div>
        </div>
        <button
          onClick={handleResetAll}
          disabled={resetHealth.isPending}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-white/60 hover:text-white/90 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
        >
          <FaSync className={`w-3 h-3 ${resetHealth.isPending ? 'animate-spin' : ''}`} />
          Reset All
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-24 skeleton rounded-lg" />
          <div className="h-32 skeleton rounded-lg" />
        </div>
      ) : (
        <>
          {/* Overview Stats */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/5 text-center">
              <div className="text-lg font-semibold text-white tabular-nums">
                {data?.pool.totalHosts || 0}
              </div>
              <div className="text-[10px] text-white/40">Total Hosts</div>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/5 text-center">
              <div className="text-lg font-semibold text-emerald-400 tabular-nums">
                {data?.pool.healthyHosts || 0}
              </div>
              <div className="text-[10px] text-white/40">Healthy</div>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/5 text-center">
              <div className="text-lg font-semibold text-red-400 tabular-nums">
                {data?.pool.unhealthyHosts || 0}
              </div>
              <div className="text-[10px] text-white/40">Unhealthy</div>
            </div>
          </div>

          {/* Health Bar */}
          <div className="mb-4">
            <div className="flex justify-between text-xs text-white/50 mb-1">
              <span>Health Rate</span>
              <span>{healthPercent.toFixed(1)}%</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${healthPercent}%` }}
                transition={{ duration: 0.5 }}
                className={`h-full rounded-full ${
                  healthPercent >= 80
                    ? 'bg-emerald-400'
                    : healthPercent >= 50
                      ? 'bg-amber-400'
                      : 'bg-red-400'
                }`}
              />
            </div>
          </div>

          {/* Circuit Breakers */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="p-2 rounded-lg bg-emerald-400/5 border border-emerald-400/10 text-center">
              <div className="text-sm font-semibold text-emerald-400 tabular-nums">
                {data?.circuitBreakers.closed || 0}
              </div>
              <div className="text-[10px] text-emerald-400/60">Closed</div>
            </div>
            <div className="p-2 rounded-lg bg-amber-400/5 border border-amber-400/10 text-center">
              <div className="text-sm font-semibold text-amber-400 tabular-nums">
                {data?.circuitBreakers.halfOpen || 0}
              </div>
              <div className="text-[10px] text-amber-400/60">Half-Open</div>
            </div>
            <div className="p-2 rounded-lg bg-red-400/5 border border-red-400/10 text-center">
              <div className="text-sm font-semibold text-red-400 tabular-nums">
                {data?.circuitBreakers.open || 0}
              </div>
              <div className="text-[10px] text-red-400/60">Open</div>
            </div>
          </div>

          {/* Host List */}
          {data?.hosts && data.hosts.length > 0 && (
            <div className="max-h-[200px] overflow-y-auto glass-scrollbar space-y-1.5">
              {data.hosts.map((host, index) => (
                <motion.div
                  key={`${host.host}:${host.port}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.03 }}
                  className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {host.isHealthy ? (
                      <FaCheckCircle className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <FaTimesCircle className="w-3 h-3 text-red-400 shrink-0" />
                    )}
                    <span className="text-white/70 truncate font-mono">
                      {host.host}:{host.port}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] ${STATE_STYLES[host.state].color} ${STATE_STYLES[host.state].bg}`}>
                      {host.state}
                    </span>
                    {!host.isHealthy && (
                      <button
                        onClick={() => handleResetHost(host.host, host.port)}
                        disabled={resetHealth.isPending}
                        className="text-white/40 hover:text-white/70"
                      >
                        <FaSync className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {/* Additional Metrics */}
          <div className="mt-4 pt-3 border-t border-white/5 flex justify-between text-xs text-white/40">
            <span>
              Avg Response: <span className="text-white/60 tabular-nums">{data?.pool.avgResponseTimeMs || 0}ms</span>
            </span>
            <span>
              Success Rate: <span className="text-white/60 tabular-nums">{data?.pool.avgSuccessRate?.toFixed(1) || 0}%</span>
            </span>
          </div>
        </>
      )}
    </GlassCard>
  )
}

