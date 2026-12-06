import {
  Backpack, BookOpen, Box, Droplets, Headphones, KeyRound, Laptop, Shirt,
  Smartphone, Trophy, Watch, type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  electronics: Headphones,
  phone: Smartphone,
  laptop: Laptop,
  bag: Backpack,
  keys: KeyRound,
  bottle: Droplets,
  clothing: Shirt,
  books: BookOpen,
  jewellery: Watch,
  sports: Trophy,
  other: Box,
};

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICONS[category] ?? Box;
  return <Icon className={cn('size-8', className)} strokeWidth={1.6} aria-hidden />;
}
