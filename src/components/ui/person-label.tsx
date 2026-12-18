import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import {
  BorderWidth,
  Radius,
  Spacing,
  TierColors,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { normalizeSkillTier } from '@/types';
import { getUserInitials } from '@/utils/format';

export interface TierBadgeProps {
  tier?: string | null;
}

/**
 * Figma HD/Tier badge (28 × 22 for S/A/B/C/D, dashed Mới pill when unassigned).
 */
export function TierBadge({ tier }: TierBadgeProps) {
  const badge = normalizeSkillTier(tier);
  const tint = TierColors[badge];
  const isNew = badge === 'Mới';

  return (
    <View
      accessibilityLabel={`Hạng ${badge}`}
      style={[
        styles.tierBadge,
        !isNew && styles.tierBadgeFixedWidth,
        {
          backgroundColor: tint.background,
          borderColor: tint.border,
          borderWidth: isNew || badge === 'C' || badge === 'D' ? BorderWidth.default : 0,
          borderStyle: tint.dashed ? 'dashed' : 'solid',
        },
      ]}>
      <Text
        style={[
          isNew ? Typography.caption11 : Typography.tierBadge,
          { color: tint.text },
        ]}>
        {badge}
      </Text>
    </View>
  );
}

export interface PersonLabelProps {
  name: string;
  avatar?: string | null;
  detail?: string;
  tier?: string | null;
  isMe?: boolean;
  isGoalkeeper?: boolean;
  goalkeeperLabel?: string;
  variant?: 'default' | 'player';
  style?: StyleProp<ViewStyle>;
}

/**
 * Player/member identity row supporting Figma `HD/Player row` (`variant="player"`: `28x28` avatar,
 * `#F4F7FF` highlight + inline `Bạn`, outline `Thủ môn` pill, `HD/Tier badge`) and `default` rows.
 */
export function PersonLabel({
  name,
  avatar,
  detail,
  tier,
  isMe = false,
  isGoalkeeper = false,
  goalkeeperLabel = 'Thủ môn',
  variant = 'default',
  style,
}: PersonLabelProps) {
  const colors = useTheme();
  const isPlayerRow = variant === 'player';

  return (
    <View
      style={[
        isPlayerRow ? styles.playerRow : styles.row,
        isPlayerRow && isMe ? { backgroundColor: colors.backgroundSelected } : null,
        style,
      ]}>
      <View
        style={[
          isPlayerRow ? styles.playerAvatar : styles.avatar,
          { backgroundColor: colors.primarySurface },
        ]}>
        <Text
          style={[
            isPlayerRow ? Typography.caption11 : Typography.metaStrong13,
            { color: colors.primary },
          ]}>
          {getUserInitials(name)}
        </Text>
        {avatar ? <Image source={avatar} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
      </View>

      <View style={styles.identity}>
        <View style={styles.nameLine}>
          <Text
            style={[
              isPlayerRow ? Typography.bodyMedium14 : Typography.title14,
              styles.nameText,
              { color: colors.text },
            ]}
            numberOfLines={1}>
            {name}
          </Text>
          {isMe ? (
            <Text style={[Typography.caption11, styles.meLabel, { color: colors.primary }]}>
              Bạn
            </Text>
          ) : null}
        </View>
        {detail ? (
          <Text style={[Typography.small12, { color: colors.textSecondary }]} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>

      {isGoalkeeper || tier !== undefined ? (
        <View style={styles.badges}>
          {isGoalkeeper ? (
            <View style={[styles.gkPill, { borderColor: colors.primary }]}>
              <Text style={[Typography.caption11, { color: colors.primary }]}>
                {goalkeeperLabel}
              </Text>
            </View>
          ) : null}
          {tier !== undefined ? <TierBadge tier={tier} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    width: '100%',
    minWidth: 0,
    minHeight: 36,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    width: '100%',
    minWidth: 0,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  playerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  nameText: {
    flexShrink: 1,
  },
  meLabel: {
    flexShrink: 0,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  gkPill: {
    borderRadius: Radius.pill,
    borderWidth: BorderWidth.default,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  tierBadge: {
    height: 22,
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierBadgeFixedWidth: {
    width: 28,
  },
});
