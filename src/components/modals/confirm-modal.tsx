import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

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

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  dismissOnBackdropPress?: boolean;
  testID?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Cross-platform confirmation dialog matching HitDad surface and button styling. */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  destructive = false,
  busy = false,
  dismissOnBackdropPress = true,
  testID,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const colors = useTheme();
  const baseTestId = testID ?? 'confirm-modal';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!busy) onCancel();
      }}>
      {visible ? (
        <View style={styles.overlay}>
          <Pressable
            style={styles.backdrop}
            disabled={busy || !dismissOnBackdropPress}
            accessibilityElementsHidden
            importantForAccessibility="no"
            onPress={() => {
              if (!busy && dismissOnBackdropPress) onCancel();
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
            <Text style={[Typography.section15, { color: colors.text }]}>{title}</Text>
            <Text style={[Typography.body14, { color: colors.textSecondary }]}>{message}</Text>
            <View style={styles.actions}>
              <AuthButton
                testID={`${baseTestId}-cancel`}
                label={cancelLabel}
                variant="secondary"
                onPress={() => {
                  if (!busy) onCancel();
                }}
                disabled={busy}
                style={styles.actionBtn}
              />
              <AuthButton
                testID={`${baseTestId}-confirm`}
                label={confirmLabel}
                onPress={onConfirm}
                loading={busy}
                disabled={busy}
                style={[
                  styles.actionBtn,
                  destructive ? { backgroundColor: colors.danger } : undefined,
                ]}
              />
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
    padding: Spacing.screen,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.dialogScrim,
  },
  dialog: {
    width: '100%',
    maxWidth: MaxContentWidth,
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
});
