import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthAlert, AuthButton } from '@/components/auth';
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

export interface FormPopupModalProps {
  visible: boolean;
  title: string;
  subtitle?: string | null;
  errorMessage?: string | null;
  errorTitle?: string;
  busy?: boolean;
  cancelLabel?: string;
  submitLabel?: string;
  destructiveSubmit?: boolean;
  submitDisabled?: boolean;
  dismissOnBackdropPress?: boolean;
  onCancel: () => void;
  onSubmit: () => void;
  children: ReactNode;
  scroll?: boolean;
  testID?: string;
}

/**
 * Reusable keyboard-aware popup container for multi-field HitDad forms with pinned header,
 * inline error slot, scrollable content area, and Hủy / Lưu footer actions.
 */
export function FormPopupModal({
  visible,
  title,
  subtitle,
  errorMessage,
  errorTitle = 'Có lỗi xảy ra',
  busy = false,
  cancelLabel = 'Hủy',
  submitLabel = 'Lưu',
  destructiveSubmit = false,
  submitDisabled = false,
  dismissOnBackdropPress = true,
  onCancel,
  onSubmit,
  children,
  scroll = true,
  testID,
}: FormPopupModalProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const baseTestId = testID ?? 'form-popup';
  const trimmedError = errorMessage?.trim();

  const handleCancel = () => {
    if (!busy) onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleCancel}>
      {visible ? (
        <KeyboardAvoidingView
          style={styles.keyboardRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View
            style={[
              styles.overlay,
              {
                paddingTop: Math.max(insets.top, Spacing.lg),
                paddingBottom: Math.max(insets.bottom, Spacing.lg),
              },
            ]}>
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
              <View style={styles.headerRow}>
                <View style={styles.headerTextCol}>
                  <Text
                    numberOfLines={2}
                    style={[Typography.cardTitle, { color: colors.text }]}>
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                      {subtitle}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  testID={`${baseTestId}-close`}
                  onPress={handleCancel}
                  disabled={busy}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                  style={({ pressed }) => [
                    styles.closeBtn,
                    { backgroundColor: colors.surfaceMuted },
                    busy && styles.disabledControl,
                    pressed && !busy && styles.pressed,
                  ]}>
                  <Ionicons name="close" size={18} color={colors.text} />
                </Pressable>
              </View>

              {trimmedError ? (
                <View style={styles.errorSlot}>
                  <AuthAlert variant="error" title={errorTitle} message={trimmedError} />
                </View>
              ) : null}

              {scroll ? (
                <ScrollView
                  style={styles.scrollArea}
                  contentContainerStyle={styles.scrollContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}>
                  {children}
                </ScrollView>
              ) : (
                <View style={styles.staticBody}>{children}</View>
              )}

              <View style={styles.actions}>
                <AuthButton
                  testID={`${baseTestId}-cancel`}
                  label={cancelLabel}
                  variant="secondary"
                  onPress={handleCancel}
                  disabled={busy}
                  style={styles.actionBtn}
                />
                <AuthButton
                  testID={`${baseTestId}-submit`}
                  label={submitLabel}
                  onPress={onSubmit}
                  loading={busy}
                  disabled={busy || submitDisabled}
                  style={[
                    styles.actionBtn,
                    destructiveSubmit ? { backgroundColor: colors.danger } : undefined,
                  ]}
                />
              </View>
            </PopupPanel>
          </View>
        </KeyboardAvoidingView>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardRoot: {
    flex: 1,
  },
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
    maxHeight: '88%',
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
    flexShrink: 0,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xs,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    marginTop: 2,
  },
  errorSlot: {
    flexShrink: 0,
  },
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  staticBody: {
    gap: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
    flexShrink: 0,
  },
  actionBtn: {
    flex: 1,
  },
  disabledControl: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
});
