'use client'

import { motion } from 'framer-motion'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { VersionDistribution } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'

interface VersionDistributionChartProps {
  distribution: VersionDistribution[]
  isLoading?: boolean
}

export function VersionDistributionChart({
  distribution,
  isLoading,
}: VersionDistributionChartProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  if (!distribution || distribution.length === 0) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <p className="text-white/60">No version data available</p>
        </div>
      </GlassCard>
    )
  }

  const colors = [
    '#3b82f6',
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#8b5cf6',
    '#ec4899',
    '#06b6d4',
  ]

  const chartData = distribution
    .sort((a, b) => b.count - a.count)
    .map((item) => ({
      version: item.version,
      count: item.count,
    }))

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-strong rounded-lg p-3 border border-white/20">
          <p className="text-white font-semibold">Version {payload[0].payload.version}</p>
          <p className="text-blue-400">
            {payload[0].value.toLocaleString()} pNodes
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <GlassCard>
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white mb-1">Version Distribution</h3>
        <p className="text-sm text-white/60">
          {distribution.length} unique versions
        </p>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="version"
            stroke="rgba(255,255,255,0.5)"
            style={{ fontSize: '12px' }}
          />
          <YAxis
            stroke="rgba(255,255,255,0.5)"
            style={{ fontSize: '12px' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" radius={[8, 8, 0, 0]}>
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </GlassCard>
  )
}


