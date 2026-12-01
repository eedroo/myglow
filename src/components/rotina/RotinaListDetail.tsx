'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Pencil, Plus } from 'lucide-react';
import {
  createRotinaTask,
  deleteRotinaList,
  deleteRotinaTask,
  moveRotinaTask,
  updateRotinaList,
  updateRotinaTask,
} from '@/actions/rotina';
import { ROTINA_FREQUENCIES, type RotinaCount, type RotinaListDef, type RotinaTaskDef } from '@/lib/rotina/types';
import { RotinaRing } from './RotinaRing';
import { RotinaIcon } from './RotinaIcon';
import { RotinaListForm } from './RotinaListForm';
import { RotinaSheet } from './RotinaSheet';
import { RotinaTaskForm, type RotinaTaskFormValue } from './RotinaTaskForm';
import { useRotinaLabels } from './useRotinaLabels';

interface RotinaListDetailProps {
  list: RotinaListDef;
  lists: RotinaListDef[];
  tasks: RotinaTaskDef[];
  today: string;
  /** Constância nas últimas 4 semanas: da lista e de cada tarefa. */
  stats: { list: RotinaCount; byTask: Record<string, RotinaCount> };
}

type Editing = { kind: 'none' } | { kind: 'list' } | { kind: 'new' } | { kind: 'task'; task: RotinaTaskDef };

/** Uma lista: as tarefas agrupadas em diárias, semanais e mensais; tocar abre a edição; "Nova tarefa" no fim. */
export function RotinaListDetail({ list, lists, tasks, today, stats }: RotinaListDetailProps) {
  const t = useTranslations('rotina');
  const terr = useTranslations();
  const router = useRouter();
  const { meta } = useRotinaLabels();
  const [editing, setEditing] = useState<Editing>({ kind: 'none' });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const close = () => setEditing({ kind: 'none' });

  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) return setError(res.error);
      close();
      after?.();
    });

  const toInput = (v: RotinaTaskFormValue) => ({
    listId: v.listId,
    title: v.title,
    notes: v.notes || null,
    frequency: v.frequency,
    interval: v.interval,
    weekdays: v.weekdays,
    monthDay: v.monthDay,
    dayPart: v.dayPart,
    minutes: v.minutes,
    startDate: v.interval > 1 && v.startDate ? v.startDate : null,
    steps: v.steps.map((st) => ({ id: st.id, title: st.title })),
  });

  const blank: RotinaTaskFormValue = {
    listId: list.id, title: '', notes: '', frequency: 'DAILY', interval: 1, weekdays: [], monthDay: null,
    dayPart: 'ANYTIME', minutes: null, startDate: today, paused: false, steps: [],
  };
  const fromTask = (task: RotinaTaskDef): RotinaTaskFormValue => ({
    ...task,
    notes: task.notes ?? '',
    steps: task.steps.map((st) => ({ key: st.id, id: st.id, title: st.title })),
  });

  return (
    <div className={`mg-rotina-detail mg-rotina-color--${list.color}`}>
      <header className="mg-rotina-detail__head">
        <RotinaIcon icon={list.icon} color={list.color} size="lg" />
        <h1 className="mg-rotina-detail__title">{list.name}</h1>
        <button type="button" className="mg-rotina-detail__edit" onClick={() => setEditing({ kind: 'list' })} aria-label={t('list.edit')}>
          <Pencil size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      {error && (
        <p className="mg-rotina-checklist__error" role="alert">
          {terr(error)}
        </p>
      )}

      {stats.list.total > 0 && (
        <div className="mg-rotina-stats">
          <RotinaRing count={stats.list} label={t('progressLabel', { ...stats.list })} />
          <div className="mg-rotina-stats__text">
            <span className="mg-rotina-stats__title">{t('stats.title')}</span>
            <span className="mg-rotina-stats__value">{t('stats.rate', { pct: Math.round((stats.list.done / stats.list.total) * 100) })}</span>
            <span className="mg-rotina-stats__hint">{t('stats.window')}</span>
          </div>
        </div>
      )}

      {tasks.length === 0 && <p className="mg-rotina-board__empty">{t('list.empty')}</p>}

      {ROTINA_FREQUENCIES.map((f) => {
        const group = tasks.filter((task) => task.frequency === f);
        if (group.length === 0) return null;
        return (
          <section key={f} className="mg-rotina-detail__group" aria-labelledby={`rotina-group-${f}`}>
            <h2 id={`rotina-group-${f}`} className="mg-rotina-board__heading">
              {t(`list.groups.${f}`)}
            </h2>
            <ul className="mg-rotina-group">
              {group.map((task, i) => (
                <li key={task.id} className={task.paused ? 'mg-rotina-group__row mg-rotina-group__row--paused' : 'mg-rotina-group__row'}>
                  <button type="button" className="mg-rotina-group__main" onClick={() => setEditing({ kind: 'task', task })}>
                    <span className="mg-rotina-group__label">
                      {task.title}
                      <span className="mg-rotina-group__sub">
                        {task.paused ? `${t('list.paused')} · ` : ''}
                        {meta(task)} · {t(`parts.${task.dayPart}`)}
                        {task.steps.length > 0 && <> · {t('steps.count', { n: task.steps.length })}</>}
                        {(stats.byTask[task.id]?.total ?? 0) > 0 && <> · {t('stats.task', { ...stats.byTask[task.id]! })}</>}
                      </span>
                    </span>
                  </button>
                  <span className="mg-rotina-group__order">
                    <button type="button" disabled={pending || i === 0} aria-label={t('list.moveUp', { title: task.title })} onClick={() => run(() => moveRotinaTask(task.id, 'up'))}>
                      <ChevronUp size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={pending || i === group.length - 1}
                      aria-label={t('list.moveDown', { title: task.title })}
                      onClick={() => run(() => moveRotinaTask(task.id, 'down'))}
                    >
                      <ChevronDown size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <button type="button" className="mg-rotina-add" onClick={() => setEditing({ kind: 'new' })}>
        <Plus size={20} strokeWidth={2.25} aria-hidden="true" />
        {t('list.newTask')}
      </button>

      <RotinaSheet
        open={editing.kind === 'list'}
        onClose={close}
        title={t('list.edit')}
        cancelLabel={t('cancel')}
        action={{ label: t('save'), form: 'rotina-edit-list', disabled: pending }}
      >
        <RotinaListForm
          id="rotina-edit-list"
          initial={{ name: list.name, color: list.color, icon: list.icon }}
          onSubmit={(v) => run(() => updateRotinaList({ id: list.id, ...v }))}
        />
        <button
          type="button"
          className="mg-rotina-danger"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t('list.deleteConfirm', { name: list.name }))) run(() => deleteRotinaList(list.id), () => router.push('/rotina/listas'));
          }}
        >
          {t('list.delete')}
        </button>
      </RotinaSheet>

      <RotinaSheet
        open={editing.kind === 'new' || editing.kind === 'task'}
        onClose={close}
        title={editing.kind === 'task' ? t('taskForm.edit') : t('taskForm.new')}
        cancelLabel={t('cancel')}
        action={{ label: editing.kind === 'task' ? t('save') : t('create'), form: 'rotina-task', disabled: pending }}
      >
        {editing.kind === 'task' ? (
          <>
            <RotinaTaskForm
              key={editing.task.id}
              id="rotina-task"
              editing
              lists={lists}
              initial={fromTask(editing.task)}
              onSubmit={(v) => run(() => updateRotinaTask({ id: editing.task.id, task: toInput(v), paused: v.paused }))}
            />
            <button
              type="button"
              className="mg-rotina-danger"
              disabled={pending}
              onClick={() => {
                if (window.confirm(t('taskForm.deleteConfirm', { title: editing.task.title }))) run(() => deleteRotinaTask(editing.task.id));
              }}
            >
              {t('taskForm.delete')}
            </button>
          </>
        ) : (
          <RotinaTaskForm id="rotina-task" editing={false} lists={lists} initial={blank} onSubmit={(v) => run(() => createRotinaTask(toInput(v)))} />
        )}
      </RotinaSheet>
    </div>
  );
}
