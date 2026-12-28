import React, { useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, Plus, Trash2 } from 'lucide-react-native';
import {
  CUSTOM_CATEGORY_COLORS,
  CUSTOM_CATEGORY_NAME_MAX,
  categoryOptions,
} from '../types';
import { useTheme, useZeitplan } from '../lib/store';
import { categoryLabel } from '../lib/i18n';
import { CenteredModal, FONT, PrimaryButton, categoryTone } from './ui';

/**
 * Pemilih kategori untuk form tugas/agenda (v2.1.8): chip kategori
 * bawaan + kustom buatan pengguna, plus tombol "Buat kategori" yang
 * membuka pop-up nama + pilihan warna pastel. Kategori baru langsung
 * terpilih. Di pop-up yang sama, kategori kustom yang sudah ada bisa
 * dihapus (agenda/tugas yang memakainya tetap ada, warnanya netral).
 *
 * Dipakai bersama oleh form Tugas, Jadwal, dan editor jadwal bersama
 * supaya perilakunya sama di semua tempat. Semua teks baru dua bahasa
 * lewat t(); kategori bawaan diterjemahkan saat ditampilkan
 * (categoryLabel), kategori kustom tampil apa adanya.
 */
export default function CategoryPicker({
  value,
  onChange,
}: {
  /** Nama kategori terpilih (bawaan atau kustom). */
  value: string;
  onChange: (categoryName: string) => void;
}) {
  const { theme, isDark } = useTheme();
  const { state, t, language, addCustomCategory, deleteCustomCategory } = useZeitplan();
  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(CUSTOM_CATEGORY_COLORS[1]);

  const options = categoryOptions(state.customCategories, isDark);
  // Kategori terpilih yang sudah tidak ada di daftar (kustom yang
  // dihapus) tetap ditampilkan sebagai chip terpilih berwarna netral,
  // supaya pengguna tahu nilai saat ini sebelum menggantinya.
  const orphanSelected = !options.some((o) => o.name === value) ? value : null;

  const chip = (name: string, color: string, toneColor: string) => {
    const selected = value === name;
    const pastel = theme.pastel[categoryTone(name, state.customCategories)];
    return (
      <TouchableOpacity
        key={name}
        style={[
          styles.chip,
          {
            backgroundColor: selected ? pastel.bg : theme.chipBg,
            borderColor: selected ? pastel.text : 'transparent',
          },
        ]}
        onPress={() => onChange(name)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        activeOpacity={0.85}>
        <View style={[styles.chipDot, { backgroundColor: color }]} />
        <Text style={[styles.chipText, { color: selected ? pastel.text : toneColor }]}>
          {categoryLabel(language, name)}
        </Text>
      </TouchableOpacity>
    );
  };

  const createCategory = () => {
    const clean = newName.trim();
    if (!clean) {
      Alert.alert(t('category.newTitle'), t('category.nameRequired'));
      return;
    }
    const created = addCustomCategory(clean, newColor);
    if (!created) {
      Alert.alert(t('category.newTitle'), t('category.nameDuplicate'));
      return;
    }
    onChange(created.name);
    setNewName('');
    setModalOpen(false);
  };

  const confirmDelete = (id: string, name: string) => {
    Alert.alert(t('category.deleteTitle'), t('category.deleteMessage', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => deleteCustomCategory(id),
      },
    ]);
  };

  const customList = state.customCategories ?? [];

  return (
    <View>
      <View style={styles.chipRow}>
        {options.map((o) => chip(o.name, o.color, theme.muted))}
        {orphanSelected
          ? chip(orphanSelected, theme.muted, theme.muted)
          : null}
        <TouchableOpacity
          style={[
            styles.chip,
            styles.createChip,
            { borderColor: theme.accent, backgroundColor: theme.accentSoft },
          ]}
          onPress={() => setModalOpen(true)}
          accessibilityRole="button"
          activeOpacity={0.85}>
          <Plus size={15} color={theme.accent} strokeWidth={2.6} />
          <Text style={[styles.chipText, { color: theme.accent }]}>
            {t('category.create')}
          </Text>
        </TouchableOpacity>
      </View>

      <CenteredModal visible={modalOpen} onClose={() => setModalOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {t('category.newTitle')}
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          placeholder={t('category.namePlaceholder')}
          placeholderTextColor={theme.muted}
          value={newName}
          onChangeText={setNewName}
          maxLength={CUSTOM_CATEGORY_NAME_MAX}
          autoCapitalize="words"
        />
        <Text style={[styles.formLabel, { color: theme.muted }]}>
          {t('category.colorLabel')}
        </Text>
        <View style={styles.colorRow}>
          {CUSTOM_CATEGORY_COLORS.map((color) => {
            const selected = newColor === color;
            return (
              <TouchableOpacity
                key={color}
                style={[
                  styles.colorDot,
                  {
                    backgroundColor: color,
                    borderColor: selected ? theme.text : 'transparent',
                    borderWidth: selected ? 2.5 : 0,
                  },
                ]}
                onPress={() => setNewColor(color)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                activeOpacity={0.85}>
                {selected ? <Check size={16} color="#FFFFFF" strokeWidth={3.2} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
        <PrimaryButton label={t('category.create')} onPress={createCategory} />

        {customList.length > 0 ? (
          <View style={styles.customSection}>
            <Text style={[styles.formLabel, { color: theme.muted }]}>
              {t('category.customList')}
            </Text>
            {customList.map((c) => (
              <View key={c.id} style={styles.customRow}>
                <View style={[styles.chipDot, { backgroundColor: c.color }]} />
                <Text style={[styles.customName, { color: theme.text }]}>
                  {categoryLabel(language, c.name)}
                </Text>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => confirmDelete(c.id, c.name)}
                  accessibilityRole="button"
                  accessibilityLabel={t('category.deleteLabel', { name: c.name })}
                  activeOpacity={0.8}>
                  <Trash2 size={17} color={theme.danger} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  createChip: { borderStyle: 'dashed' },
  chipDot: { borderRadius: 999, height: 10, width: 10 },
  chipText: { fontFamily: FONT.bold, fontSize: 13 },
  modalTitle: { fontFamily: FONT.extraBold, fontSize: 18, marginBottom: 12 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 15,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  formLabel: { fontFamily: FONT.bold, fontSize: 13, marginBottom: 8 },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  colorDot: {
    alignItems: 'center',
    borderRadius: 999,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  customSection: { marginTop: 20 },
  customRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
  },
  customName: { flex: 1, fontFamily: FONT.semiBold, fontSize: 14 },
  deleteButton: { padding: 6 },
});
