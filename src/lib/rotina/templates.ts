import type { RotinaColor, RotinaDayPart, RotinaFrequency, RotinaIcon } from './types';

/**
 * Modelos de rotina para começar com um toque. Os nomes vêm das mensagens (`rotina.templates.<key>`)
 * e ficam gravados na língua da pessoa no momento em que cria a lista (depois são dela, editáveis).
 */
export interface RotinaTemplateTask {
  key: string;
  frequency: RotinaFrequency;
  interval?: number;
  weekdays?: number[];
  monthDay?: number;
  dayPart: RotinaDayPart;
  minutes?: number;
  /** Passos (chaves em `rotina.templates.<modelo>.steps`). */
  steps?: string[];
}

export interface RotinaTemplate {
  key: string;
  color: RotinaColor;
  icon: RotinaIcon;
  tasks: RotinaTemplateTask[];
}

export const ROTINA_TEMPLATES: RotinaTemplate[] = [
  {
    key: 'home',
    color: 'blue',
    icon: 'home',
    tasks: [
      { key: 'makeBed', frequency: 'DAILY', dayPart: 'MORNING', minutes: 3 },
      { key: 'dishes', frequency: 'DAILY', dayPart: 'EVENING', minutes: 15 },
      { key: 'tidyLiving', frequency: 'DAILY', dayPart: 'EVENING', minutes: 10 },
      { key: 'trash', frequency: 'WEEKLY', weekdays: [1, 4], dayPart: 'EVENING', minutes: 5 },
      { key: 'vacuum', frequency: 'WEEKLY', dayPart: 'ANYTIME', minutes: 30 },
      { key: 'bathroom', frequency: 'WEEKLY', weekdays: [6], dayPart: 'MORNING', minutes: 30 },
      { key: 'bedding', frequency: 'WEEKLY', interval: 2, dayPart: 'ANYTIME', minutes: 15 },
      { key: 'fridge', frequency: 'MONTHLY', dayPart: 'ANYTIME', minutes: 30 },
      { key: 'windows', frequency: 'MONTHLY', dayPart: 'ANYTIME', minutes: 45 },
    ],
  },
  {
    key: 'skin',
    color: 'pink',
    icon: 'sparkles',
    tasks: [
      { key: 'morningSkin', frequency: 'DAILY', dayPart: 'MORNING', minutes: 5, steps: ['cleanse', 'serum', 'moisturize', 'spf'] },
      { key: 'eveningSkin', frequency: 'DAILY', dayPart: 'EVENING', minutes: 10, steps: ['removeMakeup', 'cleanse', 'treatment', 'moisturize'] },
      { key: 'exfoliate', frequency: 'WEEKLY', weekdays: [3], dayPart: 'EVENING', minutes: 10 },
      { key: 'mask', frequency: 'WEEKLY', weekdays: [0], dayPart: 'EVENING', minutes: 20 },
      { key: 'pillowcase', frequency: 'WEEKLY', dayPart: 'ANYTIME', minutes: 2 },
      { key: 'products', frequency: 'MONTHLY', dayPart: 'ANYTIME', minutes: 10 },
    ],
  },
  {
    key: 'laundry',
    color: 'purple',
    icon: 'shirt',
    tasks: [
      { key: 'darks', frequency: 'WEEKLY', weekdays: [1], dayPart: 'MORNING', minutes: 10 },
      { key: 'lights', frequency: 'WEEKLY', weekdays: [4], dayPart: 'MORNING', minutes: 10 },
      { key: 'towels', frequency: 'WEEKLY', weekdays: [6], dayPart: 'MORNING', minutes: 10 },
      { key: 'fold', frequency: 'WEEKLY', dayPart: 'EVENING', minutes: 20 },
      { key: 'iron', frequency: 'WEEKLY', dayPart: 'ANYTIME', minutes: 30 },
      { key: 'closet', frequency: 'MONTHLY', dayPart: 'ANYTIME', minutes: 40 },
    ],
  },
  {
    key: 'food',
    color: 'green',
    icon: 'cart',
    tasks: [
      { key: 'planMeals', frequency: 'WEEKLY', weekdays: [0], dayPart: 'MORNING', minutes: 20 },
      { key: 'shoppingList', frequency: 'WEEKLY', weekdays: [0], dayPart: 'MORNING', minutes: 10 },
      { key: 'market', frequency: 'WEEKLY', weekdays: [6], dayPart: 'MORNING', minutes: 60 },
      { key: 'mealPrep', frequency: 'WEEKLY', weekdays: [0], dayPart: 'AFTERNOON', minutes: 90 },
      { key: 'checkFridge', frequency: 'WEEKLY', weekdays: [3], dayPart: 'EVENING', minutes: 5 },
      { key: 'bigShop', frequency: 'MONTHLY', monthDay: 1, dayPart: 'ANYTIME', minutes: 90 },
      { key: 'pantry', frequency: 'MONTHLY', dayPart: 'ANYTIME', minutes: 30 },
    ],
  },
];

export const ROTINA_TEMPLATE_KEYS = ROTINA_TEMPLATES.map((t) => t.key);
export const rotinaTemplate = (key: string) => ROTINA_TEMPLATES.find((t) => t.key === key) ?? null;
