'use client'

import { motion } from 'framer-motion'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { useHealthDistribution } from '../queries'

const GRADE_COLORS = {
  A: '#22c55e',
  B: '#84cc16',
  C: '#eab308',
  D: '#f97316',
  F: '#ef4444',
}

const GRADE_LABELS = {
  A: '90-100',
  B: '80-89',
  C: '70-79',
  D: '60-69',
  F: '0-59',
}

export function HealthDistribution() {
  const { data, isLoading } = useHealthDistribution()

  const pieData = data
    ? [
        { name: 'Grade A', value: data.gradeA, grade: 'A' },
        { name: 'Grade B', value: data.gradeB, grade: 'B' },
        { name: 'Grade C', value: data.gradeC, grade: 'C' },
        { name: 'Grade D', value: data.gradeD, grade: 'D' },
        { name: 'Grade F', value: data.gradeF, grade: 'F' },
      ].filter((d) => d.value > 0)
    : []

  const total = pieData.reduce((sum, d) => sum + d.value, 0)

  return (
    <GlassCard className="p-5">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-white">Health Distribution</h3>
        <p className="text-xs text-white/40 mt-0.5">
          Average score: <span className="text-white/70">{data?.avgScore || 0}</span>
        </p>
      </div>

      {isLoading ? (
        <div className="h-[200px] skeleton rounded-lg" />
      ) : (
        <div className="flex items-center gap-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="w-[140px] h-[140px]"
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={60}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {pieData.map((entry) => (
                    <Cell
                      key={entry.grade}
                      fill={GRADE_COLORS[entry.grade as keyof typeof GRADE_COLORS]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: 'rgba(20, 20, 40, 0.95)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value: number, name: string) => [
                    `${value} nodes (${((value / total) * 100).toFixed(1)}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </motion.div>

          <div className="flex-1 space-y-2">
            {(['A', 'B', 'C', 'D', 'F'] as const).map((grade, index) => {
              const count = data?.[`grade${grade}` as keyof typeof data] as number || 0
              const percent = total ? (count / total) * 100 : 0

              return (
                <motion.div
                  key={grade}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.05 }}
                  className="flex items-center gap-2"
                >
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: GRADE_COLORS[grade] }}
                  />
                  <span className="text-xs text-white/60 w-8">
                    {grade}
                  </span>
                  <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${percent}%` }}
                      transition={{ duration: 0.5, delay: index * 0.05 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: GRADE_COLORS[grade] }}
                    />
                  </div>
                  <span className="text-xs text-white/50 w-8 text-right tabular-nums">
                    {count}
                  </span>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-4 pt-3 border-t border-white/5">
        <p className="text-[10px] text-white/30">
          A: Excellent • B: Good • C: Average • D: Below Average • F: Poor
        </p>
      </div>
    </GlassCard>
  )
}

