import Link from 'next/link';
import { CalendarCheck, CalendarDays, CalendarRange, ListChecks, type LucideIcon } from 'lucide-react';

export interface RotinaSmartCard {
  key: 'today' | 'week' | 'month' | 'lists';
  href: string;
  label: string;
  value: number;
}

const ICONS: Record<RotinaSmartCard['key'], LucideIcon> = {
  today: CalendarCheck,
  week: CalendarRange,
  month: CalendarDays,
  lists: ListChecks,
};

/** Os quatro cartões do topo (como "Hoje", "Agendados", "Todos" do app Lembretes): quanto falta em cada nível. */
export function RotinaSmartCards({ cards }: { cards: RotinaSmartCard[] }) {
  return (
    <ul className="mg-rotina-cards">
      {cards.map(({ key, href, label, value }) => {
        const Icon = ICONS[key];
        return (
          <li key={key}>
            <Link href={href} className={`mg-rotina-cards__card mg-rotina-cards__card--${key}`}>
              <span className="mg-rotina-cards__top">
                <span className="mg-rotina-cards__icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={2.25} />
                </span>
                <span className="mg-rotina-cards__value">{value}</span>
              </span>
              <span className="mg-rotina-cards__label">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
