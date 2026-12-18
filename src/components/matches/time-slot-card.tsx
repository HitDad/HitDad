import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BorderWidth, Radius, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { TimeSlot } from '@/types';
import { formatTimeRange } from '@/utils/format';
import { getTimeSlotFallbackCount } from '@/utils/sessions';

export interface TimeSlotCardProps {
  slot: TimeSlot;
  votesCount?: number;
  maxVotes?: number;
  isFinalSlot?: boolean;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/**
 * Votable kickoff window card matching Figma `TimeOption` (`02c`):
 * left `20px` radio indicator, bold time range, right vote count, and `8px` meter bar.
 */
export function TimeSlotCard({
  slot,
  votesCount,
  maxVotes,
  isFinalSlot = false,
  selected,
  disabled = false,
  onPress,
}: TimeSlotCardProps) {
  const colors = useTheme();
  const displayVotesCount =
    typeof votesCount === 'number' ? votesCount : getTimeSlotFallbackCount(slot);
  const denominator =
    typeof maxVotes === 'number' && maxVotes > 0 ? maxVotes : Math.max(displayVotesCount, 1);
  const fillPct =
    displayVotesCount > 0
      ? Math.max(6, Math.min(100, Math.round((displayVotesCount / denominator) * 100)))
      : 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: selected ? colors.backgroundSelected : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: BorderWidth.default,
        },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.radioOuter,
            {
              borderColor: selected ? colors.primary : colors.border,
            },
          ]}>
          {selected ? (
            <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
          ) : null}
        </View>

        <View style={styles.titleWrap}>
          <Text style={[Typography.timeLabel, { color: colors.text }]}>
            {formatTimeRange(slot.startTime, slot.endTime)}
          </Text>
          {isFinalSlot ? (
            <View style={[styles.finalChip, { backgroundColor: colors.primarySurface }]}>
              <Text numberOfLines={1} style={[Typography.caption11, { color: colors.primary }]}>
                Đã chốt
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={[Typography.small12, styles.countText, { color: colors.textSecondary }]}>
          {displayVotesCount} phiếu
        </Text>
      </View>

      <View style={[styles.meterTrack, { backgroundColor: colors.primarySurface }]}>
        <View
          style={[
            styles.meterFill,
            {
              backgroundColor: selected ? colors.primary : colors.primaryLight,
              width: `${fillPct}%`,
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

export interface AddTimeSlotCardProps {
  expanded?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/**
 * Trigger card matching Figma `TimeOption` `State3` (`Thêm khung giờ`) on `02c`.
 */
export function AddTimeSlotCard({
  expanded = false,
  disabled = false,
  onPress,
}: AddTimeSlotCardProps) {
  const colors = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ expanded, disabled }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: expanded ? colors.primary : colors.border,
          borderWidth: BorderWidth.default,
        },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.plusCircle,
            { backgroundColor: colors.primaryFill, borderColor: colors.border },
          ]}>
          <Ionicons
            name={expanded ? 'remove' : 'add'}
            size={13}
            color={colors.onPrimary}
          />
        </View>
        <Text style={[Typography.timeLabel, { color: colors.text }]}>
          {expanded ? 'Đóng thêm khung giờ' : 'Thêm khung giờ'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radius.card,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  plusCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  finalChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  countText: {
    flexShrink: 0,
  },
  meterTrack: {
    width: '100%',
    height: 8,
    borderRadius: Radius.xs,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: Radius.xs,
  },
  disabled: {
    opacity: 0.72,
  },
  pressed: {
    opacity: 0.85,
  },
});
