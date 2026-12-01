import { BookOpen, Car, Dumbbell, Heart, Home, Leaf, List, PawPrint, Shirt, ShoppingCart, Sparkles, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { RotinaColor, RotinaIcon as RotinaIconKey } from '@/lib/rotina/types';

export const ROTINA_ICON_COMPONENTS: Record<RotinaIconKey, LucideIcon> = {
  home: Home,
  sparkles: Sparkles,
  shirt: Shirt,
  cart: ShoppingCart,
  utensils: UtensilsCrossed,
  leaf: Leaf,
  heart: Heart,
  dumbbell: Dumbbell,
  book: BookOpen,
  paw: PawPrint,
  car: Car,
  list: List,
};

/** Círculo cheio na cor da lista com o ícone branco (como as listas do app Lembretes). */
export function RotinaIcon({ icon, color, size = 'md' }: { icon: RotinaIconKey; color: RotinaColor; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = ROTINA_ICON_COMPONENTS[icon] ?? List;
  const px = size === 'lg' ? 26 : size === 'sm' ? 14 : 18;
  return (
    <span className={`mg-rotina-icon mg-rotina-icon--${size} mg-rotina-color--${color}`} aria-hidden="true">
      <Icon size={px} strokeWidth={2.25} />
    </span>
  );
}
