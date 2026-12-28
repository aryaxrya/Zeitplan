import React, { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Library, Shapes, Type } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage, useTheme } from '../lib/store';
import { FONT } from '../lib/theme';
import { Card, IconChip, SectionTitle, SubPageHeader } from '../components/ui';
import type { PastelTone } from '../components/ui';
import { LICENSE_GROUPS, localizedLicenseText } from '../data/licenses';

const GROUP_ICONS = {
  libraries: Library,
  fonts: Type,
  icons: Shapes,
} as const;

/** Nada pastel chip ikon per grup lisensi (v2.1.8). */
/** Kunci judul grup lisensi (kerangka UI); isi lisensi tetap bahasa aslinya. */
const GROUP_TITLE_KEYS = {
  libraries: 'licenses.group.libraries',
  fonts: 'licenses.group.fonts',
  icons: 'licenses.group.icons',
  data: 'licenses.group.data',
} as const;

const GROUP_TONES: Record<string, PastelTone> = {
  libraries: 'blue',
  fonts: 'purple',
  icons: 'pink',
};

/** Layar "Lisensi sumber terbuka", seperti di Auvalys. */
export default function LicensesScreen({ onBack }: { onBack: () => void }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('licenses.title')} onBack={onBack} />

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: theme.muted }]}>
          {t('licenses.intro')}
        </Text>

        {LICENSE_GROUPS.map((group) => {
          const GroupIcon = GROUP_ICONS[group.id as keyof typeof GROUP_ICONS] ?? Library;
          const groupTitleKey = GROUP_TITLE_KEYS[group.id as keyof typeof GROUP_TITLE_KEYS];
          return (
            <View key={group.id}>
              <SectionTitle title={groupTitleKey ? t(groupTitleKey) : group.title} />
              <Card style={styles.groupCard}>
                {group.items.map((item, idx) => {
                  const localized = localizedLicenseText(item, language);
                  const key = `${group.id}:${item.name}`;
                  const isOpen = open === key;
                  return (
                    <View key={key}>
                      {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
                      <TouchableOpacity
                        style={styles.itemRow}
                        onPress={() => setOpen(isOpen ? null : key)}
                        accessibilityState={{ expanded: isOpen }}>
                        <IconChip icon={GroupIcon} tone={GROUP_TONES[group.id] ?? 'accent'} size={40} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemName, { color: theme.text }]}>{item.name}</Text>
                          <Text style={[styles.itemLicense, { color: theme.muted }]}>
                            {item.license}
                            {item.version ? ` · ${item.version}` : ''}
                          </Text>
                        </View>
                        <ChevronRight
                          size={18}
                          color={theme.muted}
                          style={isOpen ? { transform: [{ rotate: '90deg' }] } : undefined}
                        />
                      </TouchableOpacity>
                      {isOpen ? (
                        <View style={[styles.detail, { backgroundColor: theme.accentSoft }]}>
                          <Text style={[styles.detailText, { color: theme.text }]}>{localized.description}</Text>
                          <Text style={[styles.detailLabel, { color: theme.muted }]}>{t('licenses.licenseLabel')}</Text>
                          <Text style={[styles.detailText, { color: theme.text }]}>{localized.licenseSummary}</Text>
                          <TouchableOpacity
                            onPress={() =>
                              Linking.openURL(item.source).catch(() =>
                                Alert.alert(
                                  t('about.openLinkFailedTitle'),
                                  t('about.openLinkFailedMessage', { label: item.name }),
                                ),
                              )
                            }>
                            <Text style={[styles.detailSource, { color: theme.accent }]}>{item.source}</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </Card>
            </View>
          );
        })}

        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  intro: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  groupCard: { gap: 0, paddingHorizontal: 14, paddingVertical: 6 },
  divider: { height: 1, marginVertical: 2 },
  itemRow: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 11 },
  itemName: { fontFamily: FONT.bold, fontSize: 14 },
  itemLicense: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  detail: { borderRadius: 16, gap: 6, marginBottom: 10, padding: 14 },
  detailText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  detailLabel: { fontFamily: FONT.bold, fontSize: 12, marginTop: 4 },
  detailSource: { fontFamily: FONT.regular, fontSize: 12 },
  noteCard: { marginTop: 20 },
  noteText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
});
