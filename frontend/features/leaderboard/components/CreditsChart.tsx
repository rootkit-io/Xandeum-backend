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
import { CreditsHistory } from '@/types/api'
import { GlassCard } from './GlassCard'

interface CreditsChartProps {
  data: CreditsHistory[]
  currentCredits: number
  isLoading?: boolean
}

export function CreditsChart({
  data,
  currentCredits,
  isLoading,
}: CreditsChartProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  if (!data || data.length === 0) {
    return (
      <GlassCard>
        <div className="mb-4">
          <h3 className="text-xl font-bold text-white mb-1">Credits History</h3>
          <p className="text-sm text-white/60">Current: {currentCredits.toLocaleString()} credits</p>
        </div>
        <div className="flex items-center justify-center h-64">
          <p className="text-white/60">No history data available</p>
        </div>
      </GlassCard>
    )
  }

  const chartData = data
    .map((item) => ({
      date: new Date(item.recordedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
      }),
      credits: item.credits,
      change: item.creditsChange || 0,
      timestamp: item.recordedAt,
    }))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-strong rounded-lg p-3 border border-white/20">
          <p className="text-white font-semibold">{payload[0].payload.date}</p>
          <p className="text-blue-400">
            Credits: {payload[0].value.toLocaleString()}
          </p>
          {payload[0].payload.change !== 0 && (
            <p
              className={`${
                payload[0].payload.change > 0
                  ? 'text-green-400'
                  : 'text-red-400'
              }`}
            >
              Change: {payload[0].payload.change > 0 ? '+' : ''}
              {payload[0].payload.change.toLocaleString()}
            </p>
          )}
        </div>
      )
    }
    return null
  }

  return (
    <GlassCard>
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white mb-1">Credits History</h3>
        <p className="text-sm text-white/60">Current: {currentCredits.toLocaleString()} credits</p>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="colorCredits" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1} />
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
            tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="credits"
            stroke="#3b82f6"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorCredits)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </GlassCard>
  )
}

