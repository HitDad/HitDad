import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { BorderWidth, Radius, Spacing, TierColors, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { normalizeSkillTier } from '@/types';
import { getUserInitials } from '@/utils/format';

export function PersonLabel({ name, avatar, detail, tier }: {
  name: string;
  avatar?: string | null;
  detail?: string;
  tier?: string | null;
}) {
  const colors = useTheme();
  const badge = normalizeSkillTier(tier);
  const tint = TierColors[badge];

  return (
    <View style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: colors.primarySurface }]}>
        <Text style={[Typography.metaStrong13, { color: colors.primary }]}>
          {getUserInitials(name)}
        </Text>
        {avatar ? <Image source={avatar} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
      </View>
      <View style={styles.identity}>
        <Text style={[Typography.metaStrong13, { color: colors.text }]} numberOfLines={1}>{name}</Text>
        {detail ? <Text style={[Typography.small12, { color: colors.textSecondary }]}>{detail}</Text> : null}
      </View>
      {tier !== undefined ? (
        <View style={[styles.badge, { backgroundColor: tint.background, borderColor: tint.border, borderStyle: tint.dashed ? 'dashed' : 'solid' }]}>
          <Text accessibilityLabel={`Hạng ${badge}`} style={[Typography.metaStrong13, { color: tint.text }]}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1, minWidth: 0, minHeight: 36 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  identity: { flex: 1, minWidth: 0, gap: 2 },
  badge: { borderRadius: Radius.sm, borderWidth: BorderWidth.default, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
});
