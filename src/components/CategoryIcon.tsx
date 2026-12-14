import { Archive, Armchair, Baby, Bed, BedDouble, Briefcase, CookingPot, Lamp, Sofa, Table, Trees, Tv, Utensils, Package, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  sofa: Sofa, 'bed-double': BedDouble, utensils: Utensils, armchair: Armchair, table: Table, archive: Archive,
  tv: Tv, briefcase: Briefcase, baby: Baby, trees: Trees, bed: Bed, lamp: Lamp, 'cooking-pot': CookingPot,
};

export const CATEGORY_ICON_NAMES = Object.keys(ICONS);

export default function CategoryIcon({ name, size = 28 }: { name: string | null | undefined; size?: number }) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon size={size} strokeWidth={1.6} />;
}
