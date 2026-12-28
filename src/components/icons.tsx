/**
 * Ikon aplikasi Zeitplan.
 *
 * Set utama: lucide-react-native (lisensi ISC) — ikon vektor garis yang
 * konsisten di semua layar. Penyajian v2.1.8 (Soft Pastel Bento): ikon
 * tampil di atas chip pastel membulat (lihat IconChip di ui.tsx) dengan
 * warna jenuh dan stroke konsisten; tab aktif memakai stroke lebih
 * tebal + warna aksen di atas chip pastel aksen.
 * MaterialIcons dari @expo/vector-icons (ikon Material Icons
 * berlisensi Apache-2.0, paketnya MIT) dipakai di tempat yang cocok.
 */
import React from 'react';
import {
  CalendarDays,
  Home,
  ListChecks,
  NotebookPen,
  User,
} from 'lucide-react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type TabKey = 'today' | 'schedule' | 'tasks' | 'notes' | 'profile';

const TAB_ICONS = {
  today: Home,
  schedule: CalendarDays,
  tasks: ListChecks,
  notes: NotebookPen,
  profile: User,
} as const;

export function TabIcon({
  tab,
  size = 22,
  color,
  active = false,
}: {
  tab: TabKey;
  size?: number;
  color: string;
  /** Tab aktif/sedang disorot: stroke lebih tebal agar terasa "terisi". */
  active?: boolean;
}) {
  const Icon = TAB_ICONS[tab];
  return <Icon size={size} color={color} strokeWidth={active ? 2.5 : 2} />;
}

/** Pembungkus MaterialIcons agar pemakaiannya konsisten. */
export function MaterialIcon({
  name,
  size = 22,
  color,
}: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  size?: number;
  color: string;
}) {
  return <MaterialIcons name={name} size={size} color={color} />;
}
