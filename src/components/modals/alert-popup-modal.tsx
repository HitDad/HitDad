import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthButton } from '@/components/auth';
import {
  BorderWidth,
  Elevation,
  MaxContentWidth,
  Palette,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PopupPanel } from './popup-panel';

export type AlertPopupVariant = 'error' | 'warning' | 'success' | 'info';

export interface AlertPopupModalProps {
  visible: boolean;
  variant?: AlertPopupVariant;
  title: string;
  message?: string | null;
  primaryLabel?: string;
  onClose: () => void;
  retryLabel?: string;
  onRetry?: () => void;
  busy?: boolean;
  dismissOnBackdropPress?: boolean;
  testID?: string;
}

/**
 * HitDad-themed alert popup dialog supporting error, success, info, and warning states
 * with optional retry action, close button, backdrop dismiss, and Android Back support.
 */
export function AlertPopupModal({
  visible,
  variant = 'info',
  title,
  message,
  primaryLabel = 'Đóng',
  onClose,
  retryLabel = 'Thử lại',
  onRetry,
  busy = false,
  dismissOnBackdropPress = true,
  testID,
}: AlertPopupModalProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const baseTestId = testID ?? 'alert-popup';

  const variantMeta = {
    error: {
      iconName: 'alert-circle' as const,
      iconColor: colors.danger,
      badgeBg: colors.dangerBackground,
    },
    warning: {
      iconName: 'warning' as const,
      iconColor: colors.warning,
      badgeBg: colors.warningBackground,
    },
    success: {
      iconName: 'checkmark-circle' as const,
      iconColor: colors.success,
      badgeBg: colors.successBackground,
    },
    info: {
      iconName: 'information-circle' as const,
      iconColor: colors.primary,
      badgeBg: colors.primarySurface,
    },
  }[variant];

  const handleClose = () => {
    if (!busy) onClose();
  };

  const trimmedMessage = message?.trim();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}>
      {visible ? (
        <View
          style={[
            styles.overlay,
            {
              paddingTop: Math.max(insets.top, Spacing.screen),
              paddingBottom: Math.max(insets.bottom, Spacing.screen),
            },
          ]}>
          <Pressable
            style={styles.backdrop}
            disabled={busy || !dismissOnBackdropPress}
            accessibilityElementsHidden
            importantForAccessibility="no"
            onPress={() => {
              if (!busy && dismissOnBackdropPress) onClose();
            }}
          />
          <PopupPanel
            accessibilityViewIsModal
            testID={testID}
            style={[
              styles.dialog,
              Elevation.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.headerRow}>
              <View style={[styles.iconBadge, { backgroundColor: variantMeta.badgeBg }]}>
                <Ionicons name={variantMeta.iconName} size={20} color={variantMeta.iconColor} />
              </View>
              <Text style={[Typography.section15, styles.titleText, { color: colors.text }]}>
                {title}
              </Text>
              <Pressable
                testID={`${baseTestId}-close`}
                onPress={handleClose}
                disabled={busy}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Đóng thông báo"
                style={({ pressed }) => [
                  styles.closeBtn,
                  { backgroundColor: colors.surfaceMuted },
                  busy && styles.disabledControl,
                  pressed && !busy && styles.pressed,
                ]}>
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>

            {trimmedMessage ? (
              <ScrollView
                style={styles.messageScroll}
                showsVerticalScrollIndicator={false}
                accessibilityRole={
                  variant === 'error' || variant === 'warning' ? 'alert' : undefined
                }>
                <Text style={[Typography.body14, { color: colors.textSecondary }]}>
                  {trimmedMessage}
                </Text>
              </ScrollView>
            ) : null}

            <View style={styles.actions}>
              {onRetry ? (
                <>
                  <AuthButton
                    testID={`${baseTestId}-primary`}
                    label={primaryLabel}
                    variant="secondary"
                    onPress={handleClose}
                    disabled={busy}
                    style={styles.actionBtn}
                  />
                  <AuthButton
                    testID={`${baseTestId}-retry`}
                    label={retryLabel}
                    onPress={onRetry}
                    loading={busy}
                    disabled={busy}
                    style={styles.actionBtn}
                  />
                </>
              ) : (
                <AuthButton
                  testID={`${baseTestId}-primary`}
                  label={primaryLabel}
                  onPress={handleClose}
                  disabled={busy}
                  style={styles.singleActionBtn}
                />
              )}
            </View>
          </PopupPanel>
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.screen,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.dialogScrim,
  },
  dialog: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '85%',
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  titleText: {
    flex: 1,
    minWidth: 0,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  messageScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
  singleActionBtn: {
    flex: 1,
  },
  disabledControl: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
});
