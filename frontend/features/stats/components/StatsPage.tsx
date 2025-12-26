'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  useNetworkStats,
  useTrends,
  useVersionDistribution,
  useRecentEvents,
} from '../queries'
import { NetworkStatsOverview } from './NetworkStatsOverview'
import { TrendsChart } from './TrendsChart'
import { VersionDistributionChart } from './VersionDistributionChart'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaChartLine, FaClock } from 'react-icons/fa'

export function StatsPage() {
  const [trendPeriod, setTrendPeriod] = useState<'24h' | '7d' | '30d'>('24h')
  const [selectedMetric, setSelectedMetric] = useState<
    'pnodeCount' | 'onlineCount' | 'storageUsage' | 'avgCpuUsage' | 'avgMemoryUsage'
  >('pnodeCount')

  const { data: networkStats, isLoading: networkStatsLoading } = useNetworkStats()
  const { data: trends, isLoading: trendsLoading } = useTrends({ period: trendPeriod })
  const { data: versionDistribution, isLoading: versionLoading } =
    useVersionDistribution()
  const { data: recentEvents, isLoading: eventsLoading } = useRecentEvents({
    limit: 10,
  })

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-4xl font-bold text-white mb-2">Network Statistics</h1>
        <p className="text-white/60">Comprehensive analytics and insights</p>
      </motion.div>

      {/* Network Stats Overview */}
      {networkStats && (
        <NetworkStatsOverview stats={networkStats} isLoading={networkStatsLoading} />
      )}

      {/* Trends Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">Trends</h2>
          <div className="flex gap-2">
            {(['24h', '7d', '30d'] as const).map((period) => (
              <motion.button
                key={period}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setTrendPeriod(period)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  trendPeriod === period
                    ? 'glass-strong text-white'
                    : 'glass text-white/60 hover:text-white'
                }`}
              >
                {period}
              </motion.button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              {[
                { key: 'pnodeCount', label: 'Total Nodes' },
                { key: 'onlineCount', label: 'Online' },
                { key: 'storageUsage', label: 'Storage' },
                { key: 'avgCpuUsage', label: 'CPU' },
                { key: 'avgMemoryUsage', label: 'Memory' },
              ].map(({ key, label }) => (
                <motion.button
                  key={key}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() =>
                    setSelectedMetric(
                      key as
                        | 'pnodeCount'
                        | 'onlineCount'
                        | 'storageUsage'
                        | 'avgCpuUsage'
                        | 'avgMemoryUsage'
                    )
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    selectedMetric === key
                      ? 'glass-strong text-white'
                      : 'glass text-white/60 hover:text-white'
                  }`}
                >
                  {label}
                </motion.button>
              ))}
            </div>
            {trends && (
              <TrendsChart
                trends={trends}
                isLoading={trendsLoading}
                metric={selectedMetric}
              />
            )}
          </div>
          {versionDistribution && (
            <VersionDistributionChart
              distribution={versionDistribution.distribution}
              isLoading={versionLoading}
            />
          )}
        </div>
      </div>

      {/* Recent Events */}
      {recentEvents && (
        <GlassCard>
          <div className="mb-4 flex items-center gap-2">
            <FaClock className="text-white/60" />
            <h2 className="text-xl font-bold text-white">Recent Events</h2>
          </div>
          <div className="space-y-3">
            {recentEvents.events.slice(0, 10).map((event, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white font-medium">
                      {event.event.eventType || 'Event'}
                    </p>
                    <p className="text-sm text-white/60 font-mono">
                      {event.pnode.pubkey.slice(0, 8)}...{event.pnode.pubkey.slice(-6)}
                    </p>
                  </div>
                  <p className="text-xs text-white/50">
                    {new Date(event.event.occurredAt).toLocaleString()}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  )
}


