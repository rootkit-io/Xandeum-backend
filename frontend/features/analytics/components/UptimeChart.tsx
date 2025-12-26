'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { useUptimeChart } from '../queries'
import type { ChartPeriod } from '@/types/api'

const periods: { value: ChartPeriod; label: string }[] = [
  { value: '24h', label: '24H' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
]

export function UptimeChart() {
  const [period, setPeriod] = useState<ChartPeriod>('7d')
  const { data, isLoading } = useUptimeChart({ period })

  const chartData = data?.dataPoints.map((point) => ({
    time: new Date(point.timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    uptime: point.avg_uptime_hours,
    nodes: point.node_count,
  })) || []

  const avgUptime = chartData.length
    ? chartData.reduce((sum, d) => sum + d.uptime, 0) / chartData.length
    : 0

  return (
    <GlassCard className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-white">Network Uptime</h3>
          <p className="text-xs text-white/40 mt-0.5">
            Avg: <span className="text-emerald-400">{avgUptime.toFixed(1)}h</span> / 24h
          </p>
        </div>
        <div className="flex gap-1">
          {periods.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-2.5 py-1 text-xs rounded-lg transition-colors ${
                period === p.value
                  ? 'bg-white/15 text-white'
                  : 'text-white/50 hover:text-white/80'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-[180px] skeleton rounded-lg" />
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="h-[180px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="uptimeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="time"
                stroke="rgba(255,255,255,0.3)"
                fontSize={10}
                tickLine={false}
              />
              <YAxis
                stroke="rgba(255,255,255,0.3)"
                fontSize={10}
                tickLine={false}
                domain={[0, 24]}
                tickFormatter={(v) => `${v}h`}
              />
              <Tooltip
                contentStyle={{
                  background: 'rgba(20, 20, 40, 0.95)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                labelStyle={{ color: 'rgba(255,255,255,0.7)' }}
                formatter={(value: number) => [`${value.toFixed(1)} hours`, 'Avg Uptime']}
              />
              <Area
                type="monotone"
                dataKey="uptime"
                stroke="#22c55e"
                strokeWidth={2}
                fill="url(#uptimeGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>
      )}
    </GlassCard>
  )
}

