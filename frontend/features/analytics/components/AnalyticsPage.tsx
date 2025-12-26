'use client'

import { motion } from 'framer-motion'
import { NetworkOverviewCard } from './NetworkOverviewCard'
import { UptimeChart } from './UptimeChart'
import { StorageChart } from './StorageChart'
import { PerformanceChart } from './PerformanceChart'
import { HealthDistribution } from './HealthDistribution'
import { GeographicMap } from './GeographicMap'
import { AnomaliesPanel } from './AnomaliesPanel'
import { ConnectionHealth } from './ConnectionHealth'

export function AnalyticsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold text-white mb-1">Analytics Dashboard</h1>
        <p className="text-sm text-white/50">
          Monitor network performance, health metrics, and geographic distribution
        </p>
      </motion.div>

      {/* Network Overview - Full Width */}
      <NetworkOverviewCard />

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        <UptimeChart />
        <StorageChart />
        <PerformanceChart />
      </div>

      {/* Health & Geography Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HealthDistribution />
        <GeographicMap />
      </div>

      {/* Anomalies & Connection Health Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AnomaliesPanel />
        <ConnectionHealth />
      </div>
    </div>
  )
}

