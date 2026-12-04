'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

/** N5: um hábito do ritual no passo a passo: nome, posição no ritual, o timer da aura (se tiver) e "Feito". */
export function StepHabit({
  eyebrow,
  title,
  timer,
  done,
  doneLabel,
  onToggle,
}: {
  eyebrow: string;
  title: string;
  timer?: ReactNode;
  done: boolean;
  doneLabel: string;
  onToggle: (v: boolean) => void;
}) {
  return (
    <div className="mg-step mg-step-habit">
      <span className="mg-step-habit__eyebrow">{eyebrow}</span>
      <h2 className="mg-step__title">{title}</h2>
      {timer && <div className="mg-step-habit__timer">{timer}</div>}
      <button type="button" className={`mg-step-toggle${done ? ' mg-step-toggle--on' : ''}`} aria-pressed={done} onClick={() => onToggle(!done)}>
        <Check size={22} aria-hidden="true" />
        {doneLabel}
      </button>
    </div>
  );
}
