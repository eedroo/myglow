'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarCheck, CalendarDays, CalendarRange, ListChecks } from 'lucide-react';

const ITEMS = [
  { key: 'today', href: '/rotina', Icon: CalendarCheck },
  { key: 'week', href: '/rotina/semana', Icon: CalendarRange },
  { key: 'month', href: '/rotina/mes', Icon: CalendarDays },
  { key: 'lists', href: '/rotina/listas', Icon: ListChecks },
] as const;

/** Navegação própria da Rotina: Hoje · Semana · Mês · Listas. */
export function RotinaNav({ label, labels }: { label: string; labels: Record<(typeof ITEMS)[number]['key'], string> }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === '/rotina' ? pathname === '/rotina' : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav className="mg-rotina-nav" aria-label={label}>
      {ITEMS.map(({ key, href, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={key}
            href={href}
            className={active ? 'mg-rotina-nav__item mg-rotina-nav__item--active' : 'mg-rotina-nav__item'}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={22} strokeWidth={1.9} aria-hidden="true" />
            {labels[key]}
          </Link>
        );
      })}
    </nav>
  );
}
