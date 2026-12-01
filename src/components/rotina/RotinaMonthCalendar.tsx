import Link from 'next/link';
import type { DateISO } from '@/lib/dates';
import type { RotinaCount } from '@/lib/rotina/types';
import { monthGrid } from '@/lib/weeks';
import { RotinaRing } from './RotinaRing';

interface RotinaMonthCalendarProps {
  year: number;
  month: number;
  days: Record<DateISO, RotinaCount>;
  today: DateISO;
  weekdayLabels: string[];
  dayLabel: (date: DateISO, count: RotinaCount) => string;
}

/** Calendário do mês: cada dia com o anel das tarefas feitas; tocar abre o dia. */
export function RotinaMonthCalendar({ year, month, days, today, weekdayLabels, dayLabel }: RotinaMonthCalendarProps) {
  return (
    <div className="mg-rotina-calendar">
      <div className="mg-rotina-calendar__weekdays" aria-hidden="true">
        {weekdayLabels.map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </div>
      {monthGrid(year, month).map((row, r) => (
        <div key={r} className="mg-rotina-calendar__row">
          {row.map((date, i) => {
            if (!date) return <span key={i} className="mg-rotina-calendar__blank" />;
            const count = days[date] ?? { done: 0, total: 0 };
            const cls = [
              'mg-rotina-calendar__day',
              date === today ? 'mg-rotina-calendar__day--today' : '',
              date > today ? 'mg-rotina-calendar__day--future' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <Link key={date} href={`/rotina?d=${date}`} className={cls} aria-label={dayLabel(date, count)}>
                <span className="mg-rotina-calendar__num">{Number(date.slice(8))}</span>
                {count.total > 0 ? <RotinaRing count={count} size="sm" /> : <span className="mg-rotina-calendar__none" />}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
