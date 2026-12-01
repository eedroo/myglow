import { describe, expect, it } from 'vitest';
import { checkKey, checksRange, dayView, monthRemaining, monthView, weekRemaining, weekView, type RotinaContext } from './plan';
import type { RotinaListDef, RotinaTaskDef } from './types';

const home: RotinaListDef = { id: 'casa', name: 'Casa', color: 'blue', icon: 'home' };
const skin: RotinaListDef = { id: 'pele', name: 'Pele', color: 'pink', icon: 'sparkles' };

const task = (t: Partial<RotinaTaskDef> & { id: string }): RotinaTaskDef => ({
  listId: 'casa',
  title: t.id,
  notes: null,
  dayPart: 'ANYTIME',
  minutes: null,
  paused: false,
  steps: [],
  frequency: 'DAILY',
  interval: 1,
  weekdays: [],
  monthDay: null,
  startDate: '2026-11-01',
  ...t,
});

const ctx = (tasks: RotinaTaskDef[], checks: string[] = []): RotinaContext => ({ tasks, lists: [home, skin], checks: new Set(checks) });

describe('rotina: vistas', () => {
  const tasks = [
    task({ id: 'cama', dayPart: 'MORNING' }),
    task({ id: 'loica', dayPart: 'EVENING' }),
    task({ id: 'protetor', listId: 'pele', dayPart: 'MORNING' }),
    task({ id: 'banho', frequency: 'WEEKLY', weekdays: [6] }),
    task({ id: 'aspirar', frequency: 'WEEKLY' }),
    task({ id: 'frigorifico', frequency: 'MONTHLY' }),
    task({ id: 'vidros', frequency: 'MONTHLY', monthDay: 5 }),
    task({ id: 'pausada', paused: true }),
  ];

  it('dia: partes do dia, por fazer antes das feitas, semana e mês', () => {
    const v = dayView(ctx(tasks, [checkKey('cama', '2026-12-02')]), '2026-12-02', '2026-12-02');
    expect(v.parts.map((p) => p.part)).toEqual(['MORNING', 'EVENING']);
    expect(v.parts[0]!.items.map((i) => [i.taskId, i.done])).toEqual([
      ['protetor', false],
      ['cama', true],
    ]);
    expect(v.week.map((i) => [i.taskId, i.occurrence])).toEqual([['aspirar', '2026-11-29']]);
    expect(v.month.map((i) => [i.taskId, i.occurrence])).toEqual([['frigorifico', '2026-12-01']]);
    expect(v.count).toEqual({ done: 1, total: 3 });
  });

  it('dia de hoje mostra o que ficou para trás (sem as diárias); outro dia não', () => {
    const v = dayView(ctx(tasks), '2026-12-07', '2026-12-07');
    expect(v.overdue.map((i) => [i.taskId, i.occurrence])).toEqual([
      ['banho', '2026-12-05'],
      ['vidros', '2026-12-05'],
    ]);
    expect(dayView(ctx(tasks, [checkKey('banho', '2026-12-05')]), '2026-12-07', '2026-12-07').overdue).toHaveLength(1);
    expect(dayView(ctx(tasks), '2026-12-07', '2026-12-08').overdue).toHaveLength(0);
  });

  it('semana: 7 dias + flexíveis, contagem de tudo', () => {
    const v = weekView(ctx(tasks, [checkKey('aspirar', '2026-11-29')]), '2026-11-29');
    expect(v.days).toHaveLength(7);
    expect(v.days[6]!.items.map((i) => i.taskId)).toEqual(['cama', 'loica', 'banho', 'vidros', 'protetor']);
    expect(v.flexible[0]!.done).toBe(true);
    expect(v.count).toEqual({ done: 1, total: 7 * 3 + 2 + 1 });
  });

  it('mês: progresso por dia, datas do mês, flexíveis e semanas', () => {
    const v = monthView(ctx(tasks), 2026, 12);
    expect(v.days['2026-12-05']).toEqual({ done: 0, total: 5 });
    expect(v.dated.map((i) => i.occurrence)).toEqual(['2026-12-05']);
    expect(v.flexible.map((i) => i.taskId)).toEqual(['frigorifico']);
    expect(v.weeks.map((w) => w.start)).toEqual(['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']);
  });

  it('o que falta conta de hoje em diante (mais as flexíveis por fazer)', () => {
    const c = ctx(tasks, [checkKey('cama', '2026-12-04')]);
    // quinta 3 → sábado 5: 3 dias × 3 diárias + banho + vidros − 1 feita, + aspirar
    expect(weekRemaining(weekView(c, '2026-11-29'), '2026-12-03')).toBe(3 * 3 + 2 - 1 + 1);
    // 29 a 31 de dezembro: 3 × 3 diárias, + frigorífico
    expect(monthRemaining(monthView(c, 2026, 12), '2026-12-29')).toBe(9 + 1);
  });

  it('intervalo de checks cobre o que fica para trás, a semana e o mês', () => {
    expect(checksRange('2026-12-02', '2026-12-02')).toEqual({ from: '2026-11-26', to: '2026-12-02' });
    expect(checksRange('2026-12-20', '2026-12-26')).toEqual({ from: '2026-12-01', to: '2026-12-26' });
  });

  it('flexível agendada: aparece no seu dia (na parte do dia) e sai de "esta semana" só nesse dia', () => {
    const c: RotinaContext = { ...ctx(tasks), plans: new Map([[checkKey('aspirar', '2026-11-29'), '2026-12-03']]) };
    const thu = dayView(c, '2026-12-03', '2026-12-02');
    expect(thu.parts.find((p) => p.part === 'ANYTIME')!.items.map((i) => i.taskId)).toContain('aspirar');
    expect(thu.week).toHaveLength(0);
    expect(thu.count.total).toBe(4);
    const wed = dayView(c, '2026-12-02', '2026-12-02');
    expect(wed.week.map((i) => [i.taskId, i.planned])).toEqual([['aspirar', '2026-12-03']]);
    const w = weekView(c, '2026-11-29');
    expect(w.flexible).toHaveLength(0);
    expect(w.days[4]!.items.map((i) => i.taskId)).toContain('aspirar');
    // passou o dia sem fazer: ainda conta como por fazer na semana
    expect(weekRemaining(w, '2026-12-05')).toBe(3 + 2 + 1);
  });

  it('passos: estado por ocorrência', () => {
    const withSteps = [task({ id: 'pele', dayPart: 'MORNING', steps: [{ id: 's1', title: 'Limpeza' }, { id: 's2', title: 'Protetor' }] })];
    const c: RotinaContext = { ...ctx(withSteps), stepChecks: new Set([checkKey('s1', '2026-12-02')]) };
    expect(dayView(c, '2026-12-02', '2026-12-02').parts[0]!.items[0]!.steps.map((st) => st.done)).toEqual([true, false]);
    expect(dayView(c, '2026-12-03', '2026-12-02').parts[0]!.items[0]!.steps.map((st) => st.done)).toEqual([false, false]);
  });
});
