import type { ReactNode } from 'react';

/** A small sheet: mono label over a value (design bible, KPI tile). */
export function KpiTile({
  label,
  value,
  positive = false,
}: {
  label: string;
  value: ReactNode;
  /** Shows the value in `--known`, for a ▲ gain. */
  positive?: boolean;
}) {
  return (
    <div className="sheet kpi">
      <span className="label">{label}</span>
      <span className={`kpi__value${positive ? ' kpi__value--up' : ''}`}>{value}</span>
    </div>
  );
}
