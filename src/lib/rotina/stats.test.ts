import { describe, expect, it } from 'vitest';
import { checkKey } from './plan';
import { consistency, rate, statsFrom } from './stats';
import type { RotinaListDef, RotinaTaskDef } from './types';

const list: RotinaListDef = { id: 'casa', name: 'Casa', color: 'blue', icon: 'home' };
const task = (t: Partial<RotinaTaskDef> & { id: string }): RotinaTaskDef => ({
  listId: 'casa', title: t.id, notes: null, dayPart: 'ANYTIME', minutes: null, paused: false, steps: [],
  frequency: 'DAILY', interval: 1, weekdays: [], monthDay: null, startDate: '2026-11-25', ...t,
});

describe('rotina: constância', () => {
  it('fixas: dias passados contam; hoje só se já está feito; nada antes do início', () => {
    const daily = task({ id: 'cama' });
    const checks = new Set(['2026-11-25', '2026-11-27', '2026-12-01'].map((d) => checkKey('cama', d)));
    const c = consistency({ tasks: [daily], lists: [list], checks }, '2026-12-01', 28);
    // 25/11 a 30/11 = 6 dias passados (2 feitos) + hoje feito
    expect(c.byTask.get('cama')).toEqual({ done: 3, total: 7 });
    expect(consistency({ tasks: [daily], lists: [list], checks: new Set() }, '2026-12-01', 28).byTask.get('cama')).toEqual({ done: 0, total: 6 });
  });

  it('flexíveis: o período em curso só conta se já está feito', () => {
    const weekly = task({ id: 'aspirar', frequency: 'WEEKLY', startDate: '2026-11-01' });
    const none = consistency({ tasks: [weekly], lists: [list], checks: new Set() }, '2026-12-02', 28);
    expect(none.byTask.get('aspirar')).toEqual({ done: 0, total: 4 }); // semanas de 1, 8, 15 e 22 de nov
    const done = consistency({ tasks: [weekly], lists: [list], checks: new Set([checkKey('aspirar', '2026-11-29')]) }, '2026-12-02', 28);
    expect(done.byTask.get('aspirar')).toEqual({ done: 1, total: 5 });
    expect(rate(done.byList.get('casa'))).toBe(20);
    expect(rate({ done: 0, total: 0 })).toBeNull();
  });

  it('carrega checks desde o início da semana/mês que abre a janela', () => {
    expect(statsFrom('2026-12-02', 28)).toBe('2026-11-01');
  });
});
