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
import { PNodeStats } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'

interface PNodeStatsChartProps {
  stats: PNodeStats[]
  isLoading?: boolean
  metric?: 'cpu' | 'memory' | 'disk' | 'peers'
}

export function PNodeStatsChart({
  stats,
  isLoading,
  metric = 'cpu',
}: PNodeStatsChartProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  if (!stats || stats.length === 0) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <p className="text-white/60">No stats data available</p>
        </div>
      </GlassCard>
    )
  }

  const getMetricData = () => {
    switch (metric) {
      case 'cpu':
        return {
          dataKey: 'cpuUsage',
          name: 'CPU Usage',
          color: '#3b82f6',
          unit: '%',
        }
      case 'memory':
        return {
          dataKey: 'memoryUsage',
          name: 'Memory Usage',
          color: '#10b981',
          unit: '%',
        }
      case 'disk':
        return {
          dataKey: 'diskUsage',
          name: 'Disk Usage',
          color: '#f59e0b',
          unit: '%',
        }
      case 'peers':
        return {
          dataKey: 'peersCount',
          name: 'Peers Count',
          color: '#8b5cf6',
          unit: '',
        }
      default:
        return {
          dataKey: 'cpuUsage',
          name: 'CPU Usage',
          color: '#3b82f6',
          unit: '%',
        }
    }
  }

  const metricConfig = getMetricData()

  const chartData = stats
    .map((stat) => ({
      date: new Date(stat.recordedAt).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      [metricConfig.dataKey]: stat[metricConfig.dataKey as keyof PNodeStats] || 0,
      timestamp: stat.recordedAt,
    }))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-strong rounded-lg p-3 border border-white/20">
          <p className="text-white font-semibold">{payload[0].payload.date}</p>
          <p className={metricConfig.color}>
            {metricConfig.name}: {payload[0].value}
            {metricConfig.unit}
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <GlassCard>
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white mb-1">{metricConfig.name}</h3>
        <p className="text-sm text-white/60">Historical data</p>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient
              id={`color${metricConfig.dataKey}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="5%" stopColor={metricConfig.color} stopOpacity={0.8} />
              <stop offset="95%" stopColor={metricConfig.color} stopOpacity={0.1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="date"
            stroke="rgba(255,255,255,0.5)"
            style={{ fontSize: '12px' }}
          />
          <YAxis
            stroke="rgba(255,255,255,0.5)"
            style={{ fontSize: '12px' }}
            unit={metricConfig.unit}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey={metricConfig.dataKey}
            stroke={metricConfig.color}
            strokeWidth={2}
            fillOpacity={1}
            fill={`url(#color${metricConfig.dataKey})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </GlassCard>
  )
}


