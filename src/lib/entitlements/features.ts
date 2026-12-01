import type { FeatureRollout } from '@prisma/client';

/** Funcionalidades premium (F12). Sem linha em `FeatureFlag`, vale o `defaultRollout` daqui. */
export type FeatureKey = 'guide' | 'oculto' | 'rotina';

export interface FeatureDef {
  key: FeatureKey;
  defaultRollout: FeatureRollout; // usado quando não há linha em FeatureFlag
  phase: number; // só informativo no admin
}

export const FEATURES: Record<FeatureKey, FeatureDef> = {
  guide: { key: 'guide', defaultRollout: 'PREMIUM', phase: 14 },
  // Grimório Oculto: escondido para todos; o admin liberta pessoa a pessoa (excepção por utilizador).
  oculto: { key: 'oculto', defaultRollout: 'HIDDEN', phase: 20 },
  // Rotina: organizador de rotinas (casa, pele, roupa, comida…), escondido para todos; o admin liberta pessoa a pessoa.
  rotina: { key: 'rotina', defaultRollout: 'HIDDEN', phase: 21 },
};

export const FEATURE_KEYS = Object.keys(FEATURES) as FeatureKey[];
export const isFeatureKey = (k: string): k is FeatureKey => k in FEATURES;
