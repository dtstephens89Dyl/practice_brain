import { WEEK_DAYS } from '@practice-brain/core';
import type { ReactNode } from 'react';

/**
 * Seven small ruled boxes, Monday to Sunday, ticked in pencil on days with a
 * completed session. A quiet record, not a streak counter. `children` adds
 * lines under the session count (practice time, PRG-6).
 */
export function WeekBoxes({
  days,
  count,
  children,
}: {
  days: readonly boolean[];
  count: number;
  children?: ReactNode;
}) {
  return (
    <section className="sheet kpi week" aria-labelledby="week-heading">
      <h2 id="week-heading" className="label">
        This week
      </h2>
      <ol className="week__days">
        {WEEK_DAYS.map((day, i) => (
          <li key={day} className="week__day">
            <span className="week__box" aria-hidden="true">
              {days[i] === true ? '✓' : ''}
            </span>
            <span className="week__name">
              {day}
              <span className="visually-hidden">{days[i] === true ? ': practised' : ''}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="week__total">
        {count} {count === 1 ? 'session' : 'sessions'} this week
      </p>
      {children}
    </section>
  );
}
