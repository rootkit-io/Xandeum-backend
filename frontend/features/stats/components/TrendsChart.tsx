'use client'

import { motion } from 'framer-motion'
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { TrendsData } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'

interface TrendsChartProps {
  trends: TrendsData
  isLoading?: boolean
  metric?: 'pnodeCount' | 'onlineCount' | 'storageUsage' | 'avgCpuUsage' | 'avgMemoryUsage'
}

export function TrendsChart({
  trends,
  isLoading,
  metric = 'pnodeCount',
}: TrendsChartProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  const getMetricConfig = () => {
    switch (metric) {
      case 'pnodeCount':
        return {
          data: trends.pnodeCount,
          name: 'Total pNodes',
          color: '#3b82f6',
        }
      case 'onlineCount':
        return {
          data: trends.onlineCount,
          name: 'Online pNodes',
          color: '#10b981',
        }
      case 'storageUsage':
        return {
          data: trends.storageUsage,
          name: 'Storage Usage (GB)',
          color: '#f59e0b',
        }
      case 'avgCpuUsage':
        return {
          data: trends.avgCpuUsage,
          name: 'Avg CPU Usage (%)',
          color: '#ef4444',
        }
      case 'avgMemoryUsage':
        return {
          data: trends.avgMemoryUsage,
          name: 'Avg Memory Usage (%)',
          color: '#8b5cf6',
        }
      default:
        return {
          data: trends.pnodeCount,
          name: 'Total pNodes',
          color: '#3b82f6',
        }
    }
  }

  const config = getMetricConfig()

  const chartData = config.data.map((point) => ({
    timestamp: new Date(point.timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    value: point.value,
    fullTimestamp: point.timestamp,
  }))

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-strong rounded-lg p-3 border border-white/20">
          <p className="text-white font-semibold">{payload[0].payload.timestamp}</p>
          <p className={config.color}>
            {config.name}: {payload[0].value.toLocaleString()}
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <GlassCard>
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white mb-1">{config.name}</h3>
        <p className="text-sm text-white/60">Period: {trends.period}</p>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id={`color${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={config.color} stopOpacity={0.8} />
              <stop offset="95%" stopColor={config.color} stopOpacity={0.1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="timestamp"
            stroke="rgba(255,255,255,0.5)"
            style={{ fontSize: '12px' }}
          />
          <YAxis
            stroke="rgba(255,255,255,0.5)"
            style={{ fontSize: '12px' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={config.color}
            strokeWidth={2}
            fillOpacity={1}
            fill={`url(#color${metric})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </GlassCard>
  )
}


