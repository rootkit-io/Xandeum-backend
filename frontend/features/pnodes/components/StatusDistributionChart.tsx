'use client'

import { motion } from 'framer-motion'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'

interface StatusDistributionChartProps {
  distribution?: {
    online: number
    offline: number
    unknown: number
  }
  isLoading?: boolean
}

export function StatusDistributionChart({
  distribution,
  isLoading,
}: StatusDistributionChartProps) {
  if (isLoading || !distribution) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  const data = [
    { name: 'Online', value: distribution.online, color: '#10b981' },
    { name: 'Offline', value: distribution.offline, color: '#ef4444' },
    { name: 'Unknown', value: distribution.unknown, color: '#6b7280' },
  ].filter((item) => item.value > 0)

  const total = distribution.online + distribution.offline + distribution.unknown

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0]
      const percentage = ((data.value / total) * 100).toFixed(1)
      return (
        <div className="glass-strong rounded-lg p-3 border border-white/20">
          <p className="text-white font-semibold">{data.name}</p>
          <p className="text-blue-400">
            {data.value.toLocaleString()} ({percentage}%)
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <GlassCard>
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white mb-1">Status Distribution</h3>
        <p className="text-sm text-white/60">Total: {total.toLocaleString()} pNodes</p>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            outerRadius={100}
            fill="#8884d8"
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
        </PieChart>
      </ResponsiveContainer>
    </GlassCard>
  )
}


