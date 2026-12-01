'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ROTINA_COLORS, ROTINA_ICONS, type RotinaColor, type RotinaIcon as RotinaIconKey } from '@/lib/rotina/types';
import { RotinaIcon, ROTINA_ICON_COMPONENTS } from './RotinaIcon';

export interface RotinaListFormValue {
  name: string;
  color: RotinaColor;
  icon: RotinaIconKey;
}

/** Nome, cor e ícone de uma lista (pré-visualização ao vivo, como "Nova lista" no app Lembretes). */
export function RotinaListForm({
  id,
  initial,
  onSubmit,
}: {
  id: string;
  initial: RotinaListFormValue;
  onSubmit: (v: RotinaListFormValue) => void;
}) {
  const t = useTranslations('rotina.listForm');
  const [v, setV] = useState(initial);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (v.name.trim()) onSubmit({ ...v, name: v.name.trim() });
  };

  return (
    <form id={id} className="mg-rotina-form" onSubmit={submit}>
      <div className="mg-rotina-form__preview">
        <RotinaIcon icon={v.icon} color={v.color} size="lg" />
        <input
          className="mg-rotina-form__name"
          value={v.name}
          maxLength={40}
          required
          autoFocus
          aria-label={t('name')}
          placeholder={t('name')}
          onChange={(e) => setV({ ...v, name: e.target.value })}
        />
      </div>
      <fieldset className="mg-rotina-form__group">
        <legend className="mg-visually-hidden">{t('color')}</legend>
        <div className="mg-rotina-form__swatches">
          {ROTINA_COLORS.map((c) => (
            <label key={c} className={`mg-rotina-form__swatch mg-rotina-color--${c}`}>
              <input type="radio" name="color" value={c} checked={v.color === c} onChange={() => setV({ ...v, color: c })} />
              <span className="mg-visually-hidden">{t(`colors.${c}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mg-rotina-form__group">
        <legend className="mg-visually-hidden">{t('icon')}</legend>
        <div className="mg-rotina-form__icons">
          {ROTINA_ICONS.map((i) => {
            const Icon = ROTINA_ICON_COMPONENTS[i];
            return (
              <label key={i} className="mg-rotina-form__icon">
                <input type="radio" name="icon" value={i} checked={v.icon === i} onChange={() => setV({ ...v, icon: i })} />
                <Icon size={20} strokeWidth={2} aria-hidden="true" />
                <span className="mg-visually-hidden">{t(`icons.${i}`)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </form>
  );
}
