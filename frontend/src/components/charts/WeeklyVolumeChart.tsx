import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { dateFromValue } from "../../utils/calendar";
import type { VolumePoint } from "../../types";

export default function WeeklyVolumeChart({ data }: { data: VolumePoint[] }) {
  const tooltipStyle = {
    backgroundColor: "var(--surface)",
    border: "none",
    color: "var(--ink)",
  };

  const chartData = data.map((point) => ({
    week: dateFromValue(point.period_start).toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
    }),
    series: point.total_sets,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)" />
        <XAxis dataKey="week" tick={{ fontSize: 12, fill: "var(--muted)" }} />
        <YAxis width={44} tick={{ fontSize: 12, fill: "var(--muted)" }} />
        <Tooltip itemStyle={{ color: "var(--ink)" }} contentStyle={tooltipStyle} />
        <Bar isAnimationActive={false} dataKey="series" fill="var(--training)" radius={[4, 4, 0, 0]} name="Series totales" />
      </BarChart>
    </ResponsiveContainer>
  );
}
