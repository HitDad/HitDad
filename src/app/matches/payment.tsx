import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthAlert, AuthButton, AuthInput } from '@/components/auth';
import { AlertPopupModal, type AlertPopupVariant, FormPopupModal } from '@/components/modals';
import { PaymentMemberRow, VietQRCard } from '@/components/payments';
import {
  BorderWidth,
  Elevation,
  MaxContentWidth,
  Palette,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { ApiClientError } from '@/services/api';
import { paymentService } from '@/services/payments';
import { sessionService } from '@/services/sessions';
import { userService } from '@/services/users';
import type {
  MarkPaidConflictPayload,
  PaymentItem,
  PayOSLinkResponse,
  SessionDetail,
  SessionPaymentsResponse,
  UserQRCodeResponse,
} from '@/types';
import { formatSessionDateParts, formatVnd, parseVndAmount } from '@/utils/format';
import { resolvePaymentTotals } from '@/utils/payments';
import { getVietBankName, parseVietQrAmount, toQrImageUri } from '@/utils/qr-code';

type MemberFilter = 'all' | 'actionable' | 'pending' | 'confirmed';
type DisplayState = 'pending' | 'confirming' | 'confirmed' | 'overview';
type QrNoticeState = {
  variant: 'info' | 'warning';
  title: string;
  message: string;
};
type PaymentAlertState = {
  variant: AlertPopupVariant;
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
};

const PAYOS_POLL_INTERVAL_MS = 4000;
const MANUAL_POLL_INTERVAL_MS = 5000;

function hasMatchingQrAmount(
  qrRaw: string | null | undefined,
  expectedAmount: number,
): boolean {
  if (!qrRaw) return false;
  if (expectedAmount <= 0) return true;
  const qrAmount = parseVietQrAmount(qrRaw);
  return qrAmount === null || Math.round(qrAmount) === Math.round(expectedAmount);
}

function formatConfirmTimestamp(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const hh = String(parsed.getHours()).padStart(2, '0');
  const min = String(parsed.getMinutes()).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${hh}:${min}, ${dd}/${mm}`;
}

function mergePaymentIntoSessionData(
  prev: SessionPaymentsResponse | null,
  updatedPayment: PaymentItem,
): SessionPaymentsResponse | null {
  if (!prev) return prev;
  let found = false;
  const nextPayments = prev.payments.map((item) => {
    if (item.id !== updatedPayment.id) return item;
    found = true;
    return {
      ...item,
      ...updatedPayment,
      user: updatedPayment.user ?? item.user,
    };
  });
  if (!found) return prev;
  return {
    ...prev,
    payments: nextPayments,
    summary: {
      ...prev.summary,
      pending: nextPayments.filter((p) => p.status === 'PENDING').length,
      paid: nextPayments.filter((p) => p.status === 'PAID').length,
      confirmed: nextPayments.filter((p) => p.status === 'CONFIRMED').length,
      total: nextPayments.length,
    },
  };
}

export default function MatchPaymentScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const currentUserId = user?.id;
  const params = useLocalSearchParams<{ sessionId?: string }>();
  const sessionId = typeof params.sessionId === 'string' ? params.sessionId : '';

  const [screenFocused, setScreenFocused] = useState(false);
  const [paymentsData, setPaymentsData] = useState<SessionPaymentsResponse | null>(null);
  const [sessionDetail, setSessionDetail] = useState<SessionDetail | null>(null);
  const [payosLink, setPayosLink] = useState<PayOSLinkResponse | null>(null);
  const [staticQrResponse, setStaticQrResponse] = useState<UserQRCodeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingQr, setLoadingQr] = useState(false);
  const [qrNotice, setQrNotice] = useState<QrNoticeState | null>(null);
  const [isConfirmingView, setIsConfirmingView] = useState(false);
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | null>(null);

  const [markingPaid, setMarkingPaid] = useState(false);
  const [pollingNow, setPollingNow] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [recalculating, setRecalculating] = useState(false);
  const [showCostEditor, setShowCostEditor] = useState(false);
  const [costInput, setCostInput] = useState('');
  const [costFormError, setCostFormError] = useState<string | null>(null);
  const [savingCost, setSavingCost] = useState(false);
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');

  const [alertPopup, setAlertPopup] = useState<PaymentAlertState | null>(null);

  const isMountedRef = useRef(true);
  const activeSessionIdRef = useRef(sessionId);
  const loadedSessionIdRef = useRef<string | null>(null);
  const loadVersionRef = useRef(0);
  const syncEpochRef = useRef(0);
  const requestedPayosForIdRef = useRef<string | null>(null);
  const loadingQrRef = useRef(false);
  const pollInFlightRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkPaymentStatusRef = useRef<(manual?: boolean) => Promise<void>>(async () => undefined);
  const retryQrRef = useRef<() => void>(() => undefined);
  const showCostEditorRef = useRef(showCostEditor);

  useEffect(() => {
    activeSessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    showCostEditorRef.current = showCostEditor;
  }, [showCostEditor]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (loadedSessionIdRef.current !== null && loadedSessionIdRef.current !== sessionId) {
      syncEpochRef.current += 1;
      setPaymentsData(null);
      setSessionDetail(null);
      setPayosLink(null);
      setStaticQrResponse(null);
      setQrNotice(null);
      setIsConfirmingView(false);
      setAlertPopup(null);
      setCostFormError(null);
      setCostInput('');
      setShowCostEditor(false);
      requestedPayosForIdRef.current = null;
      setLoading(Boolean(sessionId));
    }
  }, [sessionId]);

  const fetchPayerStaticQr = useCallback(
    async (
      payerId: string | null | undefined,
      targetSessionId: string,
      expectedEpoch?: number,
    ): Promise<UserQRCodeResponse | null> => {
      if (!payerId) return null;
      try {
        const qrRes = await userService.getQrCode(payerId);
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          (expectedEpoch !== undefined && syncEpochRef.current !== expectedEpoch)
        ) {
          return null;
        }
        setStaticQrResponse(qrRes);
        return qrRes;
      } catch {
        return null;
      }
    },
    [],
  );

  const loadPaymentsRef = useRef<
    (isRefresh?: boolean, options?: { preserveAlert?: boolean; silent?: boolean }) => Promise<void>
  >(async () => undefined);

  const ensurePayosOrFallbackQr = useCallback(
    async (
      payment: PaymentItem,
      payerId: string | null | undefined,
      targetSessionId: string,
      options?: { explicitUserAction?: boolean },
    ) => {
      const paymentAmount = parseVndAmount(payment.amount);
      if (payment.status !== 'PENDING') return;
      if (payment.qrCode && payment.checkoutUrl && hasMatchingQrAmount(payment.qrCode, paymentAmount)) {
        return;
      }
      if (requestedPayosForIdRef.current === payment.id || loadingQrRef.current) return;

      const epoch = syncEpochRef.current;
      requestedPayosForIdRef.current = payment.id;
      loadingQrRef.current = true;
      setLoadingQr(true);
      setQrNotice(null);

      try {
        const res = await paymentService.createPayosLink(payment.id);
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          syncEpochRef.current !== epoch
        ) {
          return;
        }
        if (res.status === 'CONFIRMED' || res.payment?.status === 'CONFIRMED') {
          if (res.payment) {
            setPaymentsData((prev) => mergePaymentIntoSessionData(prev, res.payment));
          }
          setPayosLink(null);
          setStaticQrResponse(null);
          setQrNotice(null);
          setIsConfirmingView(false);
          if (options?.explicitUserAction) {
            setAlertPopup({
              variant: 'success',
              title: 'Cập nhật thanh toán',
              message: res.message || 'Thanh toán đã được xác nhận thành công!',
            });
          }
          void loadPaymentsRef.current(false, { preserveAlert: true, silent: true });
          return;
        }
        if (res.status === 'PAID' || res.payment?.status === 'PAID') {
          if (res.payment) {
            setPaymentsData((prev) => mergePaymentIntoSessionData(prev, res.payment));
          }
          setStaticQrResponse(null);
          setQrNotice(null);
          setIsConfirmingView(true);
          if (options?.explicitUserAction) {
            setAlertPopup({
              variant: 'info',
              title: 'Cập nhật thanh toán',
              message: res.message || 'Đã ghi nhận báo chuyển khoản. Đang chờ xác nhận.',
            });
          }
          void loadPaymentsRef.current(false, { preserveAlert: true, silent: true });
          return;
        }
        if (res.qrCode && !hasMatchingQrAmount(res.qrCode, paymentAmount)) {
          setPayosLink(null);
          const staticQr = await fetchPayerStaticQr(payerId, targetSessionId, epoch);
          if (
            !isMountedRef.current ||
            activeSessionIdRef.current !== targetSessionId ||
            syncEpochRef.current !== epoch
          ) {
            return;
          }
          setQrNotice({
            variant: 'warning',
            title: 'Mã QR PayOS cũ không khớp số tiền mới',
            message: staticQr?.qrCodeImage
              ? `Cổng PayOS trả về mã theo số tiền cũ. Đang hiển thị QR cá nhân của người ứng tiền để bạn chuyển đúng ${formatVnd(paymentAmount)}.`
              : `Cổng PayOS trả về mã theo số tiền cũ. Vui lòng chuyển khoản thủ công đúng ${formatVnd(paymentAmount)} rồi bấm Đã chuyển khoản / Đưa tiền mặt.`,
          });
          return;
        }
        setPayosLink(res);
        setStaticQrResponse(null);
        setQrNotice(null);
      } catch (error) {
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          syncEpochRef.current !== epoch
        ) {
          return;
        }
        if (
          error instanceof ApiClientError &&
          error.status === 400 &&
          error.message.includes('xác nhận')
        ) {
          void loadPaymentsRef.current(false, {
            preserveAlert: !options?.explicitUserAction,
            silent: !options?.explicitUserAction,
          });
          return;
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : 'Cổng PayOS tạm chưa tạo được mã VietQR động.';
        const staticQr = await fetchPayerStaticQr(payerId, targetSessionId, epoch);
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          syncEpochRef.current !== epoch
        ) {
          return;
        }
        if (staticQr?.qrCodeImage) {
          setQrNotice({
            variant: 'info',
            title: 'Đang dùng QR dự phòng',
            message: `${message} Đang hiển thị QR cá nhân của người ứng tiền.`,
          });
        } else {
          setQrNotice({
            variant: 'warning',
            title: 'Chưa thể tạo mã QR PayOS',
            message: `${message} Người ứng tiền chưa tải lên mã QR tĩnh. Vui lòng thử lại QR hoặc bấm Đã chuyển khoản / Đưa tiền mặt sau khi chuyển.`,
          });
        }
        if (options?.explicitUserAction) {
          setAlertPopup({
            variant: 'error',
            title: 'Chưa thể tạo mã QR PayOS',
            message: staticQr?.qrCodeImage
              ? `${message} Đang hiển thị QR cá nhân của người ứng tiền.`
              : message,
            retryLabel: 'Thử lại',
            onRetry: () => {
              setAlertPopup(null);
              retryQrRef.current();
            },
          });
        }
      } finally {
        loadingQrRef.current = false;
        if (isMountedRef.current && activeSessionIdRef.current === targetSessionId) {
          setLoadingQr(false);
        }
      }
    },
    [fetchPayerStaticQr],
  );

  const loadPayments = useCallback(
    async (isRefresh = false, options?: { preserveAlert?: boolean; silent?: boolean }) => {
      const targetSessionId = sessionId;
      if (!targetSessionId) {
        setLoading(false);
        return;
      }
      const version = ++loadVersionRef.current;
      syncEpochRef.current += 1;
      if (isRefresh) {
        setRefreshing(true);
      } else if (loadedSessionIdRef.current !== targetSessionId) {
        setLoading(true);
      }

      try {
        const [paymentsRes, detailRes] = await Promise.all([
          paymentService.getBySession(targetSessionId),
          sessionService.getDetail(targetSessionId).catch(() => null),
        ]);
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          loadVersionRef.current !== version
        ) {
          return;
        }

        loadedSessionIdRef.current = targetSessionId;
        setPaymentsData(paymentsRes);
        if (detailRes) {
          setSessionDetail(detailRes.session);
        }

        const resolvedCost =
          parseVndAmount(paymentsRes.session.totalCost) ||
          parseVndAmount(detailRes?.session.totalCost) ||
          parseVndAmount(paymentsRes.summary?.totalCost);
        if (resolvedCost > 0 && !showCostEditorRef.current) {
          setCostInput(String(Math.round(resolvedCost)));
        }

        if (!options?.preserveAlert && !options?.silent) {
          setAlertPopup((prev) => (prev?.variant === 'error' ? null : prev));
        }

        const mine = currentUserId
          ? paymentsRes.payments.find((p) => p.userId === currentUserId)
          : undefined;
        const resolvedPayerId = paymentsRes.session.payer?.id ?? detailRes?.session.payer?.id;

        if (!mine || mine.status === 'CONFIRMED') {
          setIsConfirmingView(false);
          setQrNotice(null);
          setPayosLink(null);
          setStaticQrResponse(null);
          requestedPayosForIdRef.current = null;
        } else if (mine.status === 'PAID') {
          setQrNotice(null);
          setStaticQrResponse(null);
          setPayosLink((prev) => (prev && prev.payment?.id !== mine.id ? null : prev));
        } else if (mine.status === 'PENDING') {
          if (
            (mine.qrCode && mine.checkoutUrl) ||
            (requestedPayosForIdRef.current !== null && requestedPayosForIdRef.current !== mine.id)
          ) {
            setQrNotice(null);
            setStaticQrResponse(null);
          }
          if (requestedPayosForIdRef.current !== null && requestedPayosForIdRef.current !== mine.id) {
            requestedPayosForIdRef.current = null;
          }
          setPayosLink((prev) =>
            prev &&
            (prev.payment?.id !== mine.id ||
              (prev.amount !== undefined &&
                prev.amount !== null &&
                parseVndAmount(prev.amount) !== parseVndAmount(mine.amount)))
              ? null
              : prev,
          );
          void ensurePayosOrFallbackQr(mine, resolvedPayerId, targetSessionId);
        }
      } catch (error) {
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          loadVersionRef.current !== version
        ) {
          return;
        }
        if (!options?.preserveAlert && !options?.silent) {
          setAlertPopup({
            variant: 'error',
            title: 'Không thể tải thông tin thanh toán',
            message:
              error instanceof ApiClientError
                ? error.message
                : 'Không thể tải thông tin thanh toán.',
            retryLabel: 'Thử lại',
            onRetry: () => {
              setAlertPopup(null);
              void loadPaymentsRef.current(isRefresh);
            },
          });
        }
      } finally {
        if (
          isMountedRef.current &&
          activeSessionIdRef.current === targetSessionId &&
          loadVersionRef.current === version
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [sessionId, currentUserId, ensurePayosOrFallbackQr],
  );

  useEffect(() => {
    loadPaymentsRef.current = loadPayments;
  }, [loadPayments]);

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      void loadPayments(false);
      return () => {
        setScreenFocused(false);
        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
          copyTimerRef.current = null;
        }
        setCopiedField(null);
      };
    }, [loadPayments]),
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const myPayment = useMemo(
    () =>
      currentUserId ? paymentsData?.payments.find((p) => p.userId === currentUserId) : undefined,
    [paymentsData, currentUserId],
  );

  const activePayosLink = useMemo(() => {
    if (!payosLink || !myPayment) return null;
    if (myPayment.status === 'CONFIRMED') return null;
    if (payosLink.payment?.id && payosLink.payment.id !== myPayment.id) return null;
    const expectedAmount = parseVndAmount(myPayment.amount);
    if (
      myPayment.status === 'PENDING' &&
      payosLink.amount !== undefined &&
      payosLink.amount !== null &&
      parseVndAmount(payosLink.amount) !== expectedAmount
    ) {
      return null;
    }
    if (payosLink.qrCode && !hasMatchingQrAmount(payosLink.qrCode, expectedAmount)) {
      return null;
    }
    return payosLink;
  }, [payosLink, myPayment]);

  const payer = paymentsData?.session.payer ?? sessionDetail?.payer ?? null;
  const hasOrderCode = Boolean(activePayosLink?.orderCode || myPayment?.orderCode);

  const checkPaymentStatus = useCallback(
    async (manual = false) => {
      const targetSessionId = sessionId;
      if (!myPayment || !targetSessionId || pollInFlightRef.current) return;

      pollInFlightRef.current = true;
      if (manual) {
        setPollingNow(true);
      }

      const epoch = syncEpochRef.current;

      try {
        if (hasOrderCode) {
          const statusRes = await paymentService.getPayosStatus(myPayment.id);
          if (
            !isMountedRef.current ||
            activeSessionIdRef.current !== targetSessionId ||
            (!manual && syncEpochRef.current !== epoch)
          ) {
            return;
          }
          if (statusRes.isPaid || statusRes.status === 'CONFIRMED') {
            if (statusRes.payment) {
              setPaymentsData((prev) => mergePaymentIntoSessionData(prev, statusRes.payment));
            }
            setIsConfirmingView(false);
            setQrNotice(null);
            setPayosLink(null);
            setStaticQrResponse(null);
            if (manual) {
              setAlertPopup({
                variant: 'success',
                title: 'Cập nhật thanh toán',
                message: 'Thanh toán đã được xác nhận thành công!',
              });
            }
            await loadPayments(false, { preserveAlert: true, silent: true });
            return;
          }
          if (statusRes.status !== myPayment.status) {
            if (statusRes.payment) {
              setPaymentsData((prev) => mergePaymentIntoSessionData(prev, statusRes.payment));
            }
            await loadPayments(false, { preserveAlert: true, silent: true });
          } else if (manual) {
            setAlertPopup({
              variant: 'info',
              title: 'Cập nhật thanh toán',
              message:
                myPayment.status === 'PAID'
                  ? 'Đã ghi nhận báo chuyển khoản. Đang chờ người thu xác nhận hoặc PayOS tự động đối soát.'
                  : 'Chưa ghi nhận giao dịch về tài khoản. Hệ thống vẫn đang tự động kiểm tra.',
            });
          }
        } else {
          const fresh = await paymentService.getBySession(targetSessionId);
          if (
            !isMountedRef.current ||
            activeSessionIdRef.current !== targetSessionId ||
            syncEpochRef.current !== epoch
          ) {
            return;
          }
          setPaymentsData(fresh);
          const updatedMine = currentUserId
            ? fresh.payments.find((p) => p.userId === currentUserId)
            : undefined;
          if (updatedMine?.status === 'CONFIRMED') {
            setIsConfirmingView(false);
            setQrNotice(null);
            setPayosLink(null);
            setStaticQrResponse(null);
            if (manual) {
              setAlertPopup({
                variant: 'success',
                title: 'Cập nhật thanh toán',
                message: 'Người thu / Admin đã xác nhận khoản thanh toán của bạn!',
              });
            }
          } else if (manual) {
            setAlertPopup({
              variant: 'info',
              title: 'Cập nhật thanh toán',
              message:
                updatedMine?.status === 'PAID'
                  ? 'Người thu chưa bấm xác nhận. Bạn có thể rời màn hình và quay lại sau.'
                  : 'Khoản thanh toán vẫn đang ở trạng thái chờ chuyển.',
            });
          }
        }
      } catch (error) {
        if (manual && isMountedRef.current && activeSessionIdRef.current === targetSessionId) {
          setAlertPopup({
            variant: 'error',
            title: 'Không thể kiểm tra thanh toán',
            message:
              error instanceof ApiClientError
                ? error.message
                : 'Không thể kiểm tra trạng thái thanh toán lúc này.',
            retryLabel: 'Thử lại',
            onRetry: () => {
              setAlertPopup(null);
              void checkPaymentStatusRef.current(true);
            },
          });
        }
      } finally {
        pollInFlightRef.current = false;
        if (manual && isMountedRef.current) {
          setPollingNow(false);
        }
      }
    },
    [myPayment, sessionId, hasOrderCode, currentUserId, loadPayments],
  );

  useEffect(() => {
    checkPaymentStatusRef.current = checkPaymentStatus;
  }, [checkPaymentStatus]);

  const myPaymentId = myPayment?.id ?? null;
  const myPaymentStatus = myPayment?.status ?? null;

  useEffect(() => {
    if (!screenFocused || !myPaymentId || myPaymentStatus === 'CONFIRMED') return;

    const shouldPoll = hasOrderCode || myPaymentStatus === 'PAID';
    if (!shouldPoll) return;

    const intervalMs = hasOrderCode ? PAYOS_POLL_INTERVAL_MS : MANUAL_POLL_INTERVAL_MS;
    const timer = setInterval(() => {
      void checkPaymentStatusRef.current(false);
    }, intervalMs);

    return () => {
      clearInterval(timer);
    };
  }, [screenFocused, myPaymentId, myPaymentStatus, hasOrderCode, sessionId]);

  const myPaymentAmount = parseVndAmount(myPayment?.amount);
  const hasValidActivePayosQr = Boolean(
    activePayosLink?.qrCode && hasMatchingQrAmount(activePayosLink.qrCode, myPaymentAmount),
  );
  const hasValidCachedPayosQr = Boolean(
    myPayment?.qrCode && hasMatchingQrAmount(myPayment.qrCode, myPaymentAmount),
  );
  const usePayosSource = hasValidActivePayosQr || hasValidCachedPayosQr;

  const activeQrRaw = hasValidActivePayosQr
    ? activePayosLink!.qrCode!
    : hasValidCachedPayosQr
      ? myPayment!.qrCode!
      : (staticQrResponse?.qrCodeImage ?? null);
  const qrImageUri = useMemo(() => toQrImageUri(activeQrRaw), [activeQrRaw]);
  const isFallbackStaticQr = !usePayosSource && Boolean(staticQrResponse?.qrCodeImage);

  const effectiveCheckoutUrl = usePayosSource
    ? (activePayosLink?.checkoutUrl || myPayment?.checkoutUrl || null)
    : null;
  const effectiveAccountName = usePayosSource
    ? ((hasValidActivePayosQr ? activePayosLink?.accountName : myPayment?.accountName) ||
      payer?.displayName ||
      'Thủ quỹ CLB HitDad')
    : (payer?.displayName || 'Thủ quỹ CLB HitDad');
  const effectiveBin = usePayosSource
    ? (hasValidActivePayosQr ? activePayosLink?.bin : myPayment?.bin)
    : undefined;
  const effectiveBankLabel = usePayosSource
    ? (getVietBankName(effectiveBin) ?? (payer?.bankInfo?.trim() || null))
    : (payer?.bankInfo?.trim() || null);
  const effectiveAccountNumber = usePayosSource
    ? ((hasValidActivePayosQr
        ? activePayosLink?.accountNumber?.trim()
        : myPayment?.accountNumber?.trim()) || null)
    : null;

  const dateParts = formatSessionDateParts(sessionDetail?.playDate ?? '');
  const fallbackMemoDate = dateParts.slashDate !== '--/--' ? dateParts.slashDate.replace('/', '') : '';
  const effectiveMemo =
    activePayosLink?.description ||
    myPayment?.description ||
    (`HITDAD ${fallbackMemoDate} ${user?.displayName ?? ''}`.trim() || 'HITDAD TIEN SAN');

  const isAdmin = user?.role === 'ADMIN';
  const isPayer = Boolean(user?.id && payer?.id === user.id);
  const canManagePayments = isAdmin || isPayer;

  const displayState: DisplayState = (() => {
    if (!myPayment) return 'overview';
    if (myPayment.status === 'CONFIRMED') return 'confirmed';
    if (myPayment.status === 'PAID' || isConfirmingView) return 'confirming';
    return 'pending';
  })();

  const summary = paymentsData?.summary ?? {
    totalCost: 0,
    pending: 0,
    paid: 0,
    confirmed: 0,
    total: 0,
  };
  const {
    totalCost,
    splitCount: effectiveSplitCount,
    perPerson,
  } = resolvePaymentTotals(paymentsData, sessionDetail);
  const myShareAmount = myPayment
    ? myPayment.amount !== null && myPayment.amount !== undefined
      ? parseVndAmount(myPayment.amount)
      : perPerson
    : perPerson;

  const handleCopy = async (field: 'account' | 'memo', value: string | null) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    setCopiedField(field);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  };

  const handleRetryQr = () => {
    if (!myPayment || loadingQrRef.current) return;
    setAlertPopup(null);
    requestedPayosForIdRef.current = null;
    void ensurePayosOrFallbackQr(myPayment, payer?.id, sessionId, { explicitUserAction: true });
  };

  useEffect(() => {
    retryQrRef.current = handleRetryQr;
  });

  const handleOpenBankApp = async () => {
    if (!effectiveCheckoutUrl || !/^https?:\/\//i.test(effectiveCheckoutUrl) || markingPaid) return;
    setAlertPopup(null);
    setIsConfirmingView(true);
    try {
      await WebBrowser.openBrowserAsync(effectiveCheckoutUrl);
    } catch {
      await Linking.openURL(effectiveCheckoutUrl).catch(() => undefined);
    } finally {
      void checkPaymentStatusRef.current(false);
    }
  };

  const handleMarkPaid = async () => {
    const targetSessionId = sessionId;
    if (!myPayment || markingPaid) return;
    syncEpochRef.current += 1;
    setMarkingPaid(true);
    setAlertPopup(null);

    try {
      const res = await paymentService.markPaid(myPayment.id);
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;

      const syncedPayment = res.payment;
      const resolvedStatus = res.status ?? syncedPayment?.status ?? 'PAID';
      setPaymentsData((prev) =>
        mergePaymentIntoSessionData(
          prev,
          syncedPayment ?? { ...myPayment, status: resolvedStatus },
        ),
      );

      if (resolvedStatus === 'CONFIRMED') {
        setIsConfirmingView(false);
        setQrNotice(null);
        setPayosLink(null);
        setStaticQrResponse(null);
        requestedPayosForIdRef.current = null;
        setAlertPopup({
          variant: 'success',
          title: 'Cập nhật thanh toán',
          message: 'Khoản thanh toán của bạn đã được xác nhận!',
        });
      } else {
        setIsConfirmingView(true);
        setQrNotice(null);
        setAlertPopup({
          variant: 'info',
          title: 'Cập nhật thanh toán',
          message: res.alreadyPaid
            ? 'Khoản thanh toán của bạn đã được báo chuyển trước đó. Đang chờ xác nhận.'
            : res.message || 'Đã ghi nhận báo chuyển khoản. Đang chờ xác nhận.',
        });
      }

      await loadPayments(false, { preserveAlert: true, silent: true });
    } catch (error) {
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;

      const conflictPayload =
        error instanceof ApiClientError && error.raw && typeof error.raw === 'object'
          ? (error.raw as Partial<MarkPaidConflictPayload>)
          : undefined;

      const resolvedStatus = conflictPayload?.status ?? conflictPayload?.payment?.status;
      const isAlreadyConfirmed =
        error instanceof ApiClientError &&
        (error.code === 'PAYMENT_ALREADY_CONFIRMED' || resolvedStatus === 'CONFIRMED');

      if (conflictPayload?.payment) {
        setPaymentsData((prev) =>
          mergePaymentIntoSessionData(prev, conflictPayload.payment as PaymentItem),
        );
      } else if (isAlreadyConfirmed) {
        setPaymentsData((prev) =>
          mergePaymentIntoSessionData(prev, { ...myPayment, status: 'CONFIRMED' }),
        );
      }

      if (isAlreadyConfirmed) {
        setIsConfirmingView(false);
        setQrNotice(null);
        setPayosLink(null);
        setStaticQrResponse(null);
        requestedPayosForIdRef.current = null;
        setAlertPopup({
          variant: 'success',
          title: 'Cập nhật thanh toán',
          message: 'Khoản thanh toán của bạn đã được xác nhận trước đó!',
        });
        await loadPayments(false, { preserveAlert: true, silent: true });
      } else {
        if (resolvedStatus === 'PAID') {
          setIsConfirmingView(true);
          setQrNotice(null);
        } else if (resolvedStatus === 'PENDING') {
          setIsConfirmingView(false);
        }

        setAlertPopup({
          variant: 'error',
          title: 'Không thể cập nhật thanh toán',
          message:
            error instanceof ApiClientError
              ? error.message
              : 'Không thể đánh dấu đã chuyển khoản lúc này.',
          retryLabel: 'Thử lại',
          onRetry: () => {
            setAlertPopup(null);
            void handleMarkPaid();
          },
        });

        if (error instanceof ApiClientError) {
          await loadPayments(false, { preserveAlert: true, silent: true });
        }
      }
    } finally {
      if (isMountedRef.current) {
        setMarkingPaid(false);
      }
    }
  };

  const handleConfirmPayment = async (payment: PaymentItem) => {
    const targetSessionId = sessionId;
    if (!canManagePayments || confirmingId) return;
    syncEpochRef.current += 1;
    setConfirmingId(payment.id);
    setAlertPopup(null);

    try {
      const res = await paymentService.confirm(payment.id);
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;
      if (res.payment) {
        setPaymentsData((prev) => mergePaymentIntoSessionData(prev, res.payment));
      }
      if (payment.id === myPayment?.id) {
        setIsConfirmingView(false);
        setQrNotice(null);
        setPayosLink(null);
        setStaticQrResponse(null);
        requestedPayosForIdRef.current = null;
      }
      setAlertPopup({
        variant: 'success',
        title: 'Cập nhật thanh toán',
        message: res.sessionCompleted
          ? 'Đã xác nhận! Toàn bộ thành viên đã nộp đủ, trận đấu chuyển sang Hoàn thành.'
          : res.message || `Đã xác nhận khoản đóng tiền của ${payment.user?.displayName ?? 'thành viên'}.`,
      });
      await loadPayments(false, { preserveAlert: true, silent: true });
    } catch (error) {
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;
      setAlertPopup({
        variant: 'error',
        title: 'Không thể xác nhận thanh toán',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể xác nhận khoản thanh toán.',
        retryLabel: 'Thử lại',
        onRetry: () => {
          setAlertPopup(null);
          void handleConfirmPayment(payment);
        },
      });
      if (error instanceof ApiClientError) {
        await loadPayments(false, { preserveAlert: true, silent: true });
      }
    } finally {
      if (isMountedRef.current) {
        setConfirmingId(null);
      }
    }
  };

  const handleRecalculate = async () => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || recalculating) return;
    syncEpochRef.current += 1;
    setRecalculating(true);
    setAlertPopup(null);

    try {
      const res = await paymentService.recalculateForSession(targetSessionId);
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;
      setPayosLink(null);
      setStaticQrResponse(null);
      setQrNotice(null);
      setIsConfirmingView(false);
      requestedPayosForIdRef.current = null;
      setAlertPopup({
        variant: 'success',
        title: 'Cập nhật thanh toán',
        message:
          res.message ||
          `Đã tính lại tiền sân: ${formatVnd(res.amountPerPerson)}/người (${res.totalAttendees} người).`,
      });
      await loadPayments(false, { preserveAlert: true, silent: true });
    } catch (error) {
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;
      setAlertPopup({
        variant: 'error',
        title: 'Không thể tính lại tiền sân',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tính lại tiền sân lúc này.',
        retryLabel: 'Thử lại',
        onRetry: () => {
          setAlertPopup(null);
          void handleRecalculate();
        },
      });
    } finally {
      if (isMountedRef.current) {
        setRecalculating(false);
      }
    }
  };

  const handleSaveTotalCost = async () => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || savingCost) return;
    const digitsOnly = costInput.replace(/[^\d]/g, '');
    const numericCost = Number.parseInt(digitsOnly, 10);
    if (!Number.isFinite(numericCost) || numericCost <= 0) {
      setCostFormError('Vui lòng nhập tổng chi phí hợp lệ (lớn hơn 0đ).');
      return;
    }

    syncEpochRef.current += 1;
    setSavingCost(true);
    setCostFormError(null);

    try {
      await sessionService.update(targetSessionId, {
        totalCost: numericCost,
        payerId: payer?.id ?? user?.id,
      });

      const recalc = await paymentService.recalculateForSession(targetSessionId).catch(() => null);
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;
      setShowCostEditor(false);
      setCostFormError(null);
      setPayosLink(null);
      setStaticQrResponse(null);
      setQrNotice(null);
      setIsConfirmingView(false);
      requestedPayosForIdRef.current = null;
      setAlertPopup({
        variant: 'success',
        title: 'Cập nhật thanh toán',
        message:
          recalc?.message ??
          `Đã cập nhật tổng chi phí ${formatVnd(numericCost)}. Nếu chưa có khoản thu, hãy điểm danh và bấm "Tính lại tiền sân".`,
      });
      await loadPayments(false, { preserveAlert: true, silent: true });
    } catch (error) {
      if (!isMountedRef.current || activeSessionIdRef.current !== targetSessionId) return;
      setCostFormError(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể cập nhật tổng chi phí.',
      );
    } finally {
      if (isMountedRef.current) {
        setSavingCost(false);
      }
    }
  };

  const filteredPayments = useMemo(() => {
    const list = paymentsData?.payments ?? [];
    if (memberFilter === 'actionable') return list.filter((p) => p.status === 'PAID');
    if (memberFilter === 'pending') return list.filter((p) => p.status === 'PENDING');
    if (memberFilter === 'confirmed') return list.filter((p) => p.status === 'CONFIRMED');
    return list;
  }, [paymentsData, memberFilter]);

  const headerChipLabel = (() => {
    if (displayState === 'confirmed') return 'Đã trả';
    if (displayState === 'confirming') return 'Đang xác nhận';
    if (displayState === 'pending') return 'Chưa trả';
    if (summary.total > 0) return `${summary.confirmed}/${summary.total} đã thu`;
    return totalCost > 0 ? 'Đã có chi phí' : 'Chưa chốt phí';
  })();

  const heroMeta = (() => {
    if (displayState === 'confirmed' && myPayment) {
      return {
        label: 'Bạn đã trả',
        amount: formatVnd(myShareAmount),
        caption: 'Admin / người ứng tiền đã xác nhận nhận tiền',
      };
    }
    if (displayState === 'confirming' && myPayment) {
      return {
        label: 'Phần của bạn',
        amount: formatVnd(myShareAmount),
        caption: hasOrderCode
          ? 'Đang chờ tiền về tài khoản người thu'
          : 'Đã báo chuyển khoản, chờ người thu xác nhận',
      };
    }
    if (displayState === 'pending' && myPayment) {
      return {
        label: 'Phần của bạn',
        amount: formatVnd(myShareAmount),
        caption: payer
          ? `Chuyển cho ${payer.displayName}`
          : 'Quét mã VietQR hoặc chuyển khoản theo thông tin bên dưới',
      };
    }
    return {
      label: 'Tổng chi phí trận',
      amount: formatVnd(totalCost),
      caption:
        summary.total > 0
          ? `${formatVnd(perPerson)}/người · ${summary.total} người đóng tiền`
          : totalCost > 0
            ? 'Đã chốt tổng chi phí, chờ chia khoản đóng tiền'
            : 'Admin có thể nhập tổng chi phí và chia tiền bên dưới',
    };
  })();

  const subtitleText = sessionDetail
    ? dateParts.slashDate !== '--/--'
      ? `${sessionDetail.title}, ${dateParts.slashDate}`
      : sessionDetail.title
    : 'Quyết toán tiền sân';

  const handleOpenCostEditor = () => {
    setCostInput(totalCost > 0 ? String(Math.round(totalCost)) : '');
    setCostFormError(null);
    setShowCostEditor(true);
  };

  const handleCloseCostEditor = () => {
    if (savingCost) return;
    setShowCostEditor(false);
    setCostFormError(null);
  };

  const hasHeroOverlap = !loading && Boolean(paymentsData);
  const amountText = heroMeta.amount;
  const amountPrefix = amountText.endsWith('đ') ? amountText.slice(0, -1) : amountText;
  const amountSuffix = amountText.endsWith('đ') ? 'đ' : '';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />

      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadPayments(true)}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.scrollContent}>
        {/* Blue Hero Header matching Figma 03 / 03b / 03c */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.primaryFill,
              paddingTop: insets.top + 6,
              paddingBottom: hasHeroOverlap ? 47 : 22,
            },
          ]}>
          <Image
            source={require('@/assets/images/hitdad-pitch-lines.png')}
            style={styles.pitchOverlay}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />

          <View style={styles.headerInner}>
            <View style={styles.topBar}>
              <Pressable
                onPress={() => router.back()}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                style={({ pressed }) => [
                  styles.backBtn,
                  { backgroundColor: colors.onPrimaryOverlay },
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="chevron-back" size={20} color={colors.onPrimary} />
              </Pressable>

              <View style={styles.headerTitleCol}>
                <Text numberOfLines={1} style={[Typography.title14, { color: colors.onPrimary }]}>
                  Thanh toán
                </Text>
                <Text
                  numberOfLines={1}
                  style={[Typography.headerSub11, { color: colors.onPrimaryMuted }]}>
                  {subtitleText}
                </Text>
              </View>

              <View style={[styles.headerChip, { backgroundColor: Palette.white }]}>
                <Text numberOfLines={1} style={[Typography.chip12, { color: colors.primary }]}>
                  {headerChipLabel}
                </Text>
              </View>
            </View>

            <View style={styles.heroAmountBlock}>
              <Text style={[Typography.meta13, { color: colors.onPrimaryMuted }]}>
                {heroMeta.label}
              </Text>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[Typography.amount, { color: colors.onPrimary }]}>
                {amountPrefix}
                {amountSuffix ? (
                  <Text style={[Typography.currency, { color: colors.onPrimary }]}>
                    {amountSuffix}
                  </Text>
                ) : null}
              </Text>
              <Text numberOfLines={2} style={[Typography.meta13, { color: colors.onPrimaryMuted }]}>
                {heroMeta.caption}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : !paymentsData ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Text style={[Typography.section15, { color: colors.text }]}>
                Chưa thể tải dữ liệu thanh toán
              </Text>
              <AuthButton label="Thử lại" onPress={() => void loadPayments(false)} />
            </View>
          ) : (
            <>
              {/* Top Interactive QR Card (03) */}
              {displayState === 'pending' && myPayment ? (
                <View style={[styles.pendingGroup, hasHeroOverlap && styles.qrHeroOverlap]}>
                  <VietQRCard
                    qrImageUri={qrImageUri}
                    loadingQr={loadingQr}
                    isFallbackStaticQr={isFallbackStaticQr}
                    accountName={effectiveAccountName}
                    bankLabel={effectiveBankLabel}
                    accountNumber={effectiveAccountNumber}
                    transferMemo={effectiveMemo}
                    copiedField={copiedField}
                    onCopyAccount={
                      effectiveAccountNumber
                        ? () => void handleCopy('account', effectiveAccountNumber)
                        : undefined
                    }
                    onCopyMemo={() => void handleCopy('memo', effectiveMemo)}
                    onRetryQr={handleRetryQr}
                  />

                  {qrNotice ? (
                    <View style={styles.noticeStack}>
                      <AuthAlert
                        variant={qrNotice.variant}
                        title={qrNotice.title}
                        message={qrNotice.message}
                      />
                      {!loadingQr ? (
                        <AuthButton
                          label="Thử tạo lại QR PayOS"
                          variant="secondary"
                          onPress={handleRetryQr}
                        />
                      ) : null}
                    </View>
                  ) : null}

                  {effectiveCheckoutUrl ? (
                    <AuthButton
                      label="Đã chuyển khoản / Đưa tiền mặt"
                      variant="secondary"
                      onPress={() => void handleMarkPaid()}
                      loading={markingPaid}
                    />
                  ) : null}
                </View>
              ) : null}

              {/* Bill Split Summary Card (Figma Bill split; floats over hero on 03c / 03b) */}
              <View
                style={[
                  styles.billCard,
                  displayState !== 'pending' && hasHeroOverlap && styles.billHeroOverlap,
                  displayState !== 'pending' && hasHeroOverlap && Elevation.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <View style={styles.billRow}>
                  <Text style={[Typography.meta13, { color: colors.textSecondary }]}>
                    Tổng chi phí trận
                  </Text>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                    {formatVnd(totalCost)}
                  </Text>
                </View>

                <View style={styles.billRow}>
                  <Text style={[Typography.meta13, { color: colors.textSecondary }]}>
                    {effectiveSplitCount > 0
                      ? `Chia đều ${effectiveSplitCount} người`
                      : 'Số người chia tiền'}
                  </Text>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                    {effectiveSplitCount > 0 ? `÷ ${effectiveSplitCount}` : '--'}
                  </Text>
                </View>

                <View style={styles.billRow}>
                  <Text style={[Typography.meta13, { color: colors.textSecondary }]}>
                    Người ứng tiền
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[Typography.metaStrong13, styles.billRightText, { color: colors.text }]}>
                    {payer?.displayName ?? 'Chưa chỉ định'}
                  </Text>
                </View>

                <View style={[styles.billRow, styles.billTotalRow, { borderTopColor: colors.border }]}>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                    {displayState === 'confirmed'
                      ? 'Bạn đã chuyển'
                      : myPayment
                        ? 'Bạn cần chuyển'
                        : 'Mỗi người'}
                  </Text>
                  <Text style={[Typography.metaStrong13, { color: colors.primary }]}>
                    {myPayment || perPerson > 0 ? formatVnd(myShareAmount) : '--'}
                  </Text>
                </View>
              </View>

              {/* Confirming / Confirmed Status Details & Actions */}
              {displayState === 'confirming' && myPayment ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <View style={styles.stateRow}>
                    <View style={[styles.stateIcon, { backgroundColor: colors.primarySurface }]}>
                      <ActivityIndicator size="small" color={colors.primary} />
                    </View>
                    <View style={styles.stateTextCol}>
                      <Text style={[Typography.title14, { color: colors.text }]}>
                        {myPayment.status === 'PAID'
                          ? 'Đã báo chuyển khoản · Chờ xác nhận'
                          : 'Đang tự động kiểm tra giao dịch PayOS'}
                      </Text>
                      <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                        {myPayment.status === 'PAID'
                          ? hasOrderCode
                            ? 'Khoản đóng tiền đang chờ người thu xác nhận hoặc PayOS tự động đối soát.'
                            : 'Khoản đóng tiền của bạn đang chờ người ứng tiền hoặc Admin xác nhận.'
                          : 'Hệ thống tự động cập nhật ngay khi tiền về tài khoản. Nếu bạn đưa tiền mặt, người thu cũng có thể bấm xác nhận.'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.inlineBtnsRow}>
                    <AuthButton
                      label="Kiểm tra ngay"
                      variant="secondary"
                      onPress={() => void checkPaymentStatus(true)}
                      loading={pollingNow}
                      style={styles.flex}
                    />
                    {myPayment.status === 'PENDING' ? (
                      <AuthButton
                        label="Xem lại mã QR"
                        variant="secondary"
                        onPress={() => setIsConfirmingView(false)}
                        style={styles.flex}
                      />
                    ) : null}
                  </View>
                </View>
              ) : null}

              {displayState === 'confirmed' && myPayment ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                  ]}>
                  <View style={styles.stateRow}>
                    <View style={[styles.stateIcon, { backgroundColor: colors.successBackground }]}>
                      <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                    </View>
                    <View style={styles.stateTextCol}>
                      <Text style={[Typography.title14, { color: colors.success }]}>
                        {dateParts.slashDate !== '--/--'
                          ? `Đã gạch nợ buổi ${dateParts.slashDate}`
                          : 'Đã hoàn tất thanh toán'}
                      </Text>
                      <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                        {formatConfirmTimestamp(myPayment.confirmedAt)
                          ? `Xác nhận lúc ${formatConfirmTimestamp(myPayment.confirmedAt)}`
                          : 'Khoản tiền sân của bạn đã được xác nhận'}
                        {payer ? ` · Người thu: ${payer.displayName}` : ''}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}

              {/* Collection Progress & Members Breakdown */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={[Typography.section15, styles.sectionTitle, { color: colors.text }]}>
                    Tiến độ đóng tiền
                  </Text>
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                    {summary.confirmed}/{summary.total} đã xác nhận
                  </Text>
                </View>

                <View style={styles.progressChips}>
                  <View style={[styles.summaryChip, { backgroundColor: colors.successBackground }]}>
                    <Text style={[Typography.chip12, { color: colors.success }]}>
                      Đã xác nhận · {summary.confirmed}
                    </Text>
                  </View>
                  <View style={[styles.summaryChip, { backgroundColor: colors.primarySurface }]}>
                    <Text style={[Typography.chip12, { color: colors.primary }]}>
                      Đã báo chuyển · {summary.paid}
                    </Text>
                  </View>
                  <View style={[styles.summaryChip, { backgroundColor: colors.warningBackground }]}>
                    <Text style={[Typography.chip12, { color: colors.warning }]}>
                      Chờ chuyển · {summary.pending}
                    </Text>
                  </View>
                </View>

                {paymentsData.payments.length > 0 ? (
                  <>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.filterRow}>
                      {(
                        [
                          { key: 'all', label: `Tất cả · ${paymentsData.payments.length}` },
                          { key: 'actionable', label: `Chờ xác nhận · ${summary.paid}` },
                          { key: 'pending', label: `Chưa trả · ${summary.pending}` },
                          { key: 'confirmed', label: `Đã xác nhận · ${summary.confirmed}` },
                        ] as const
                      ).map((chip) => {
                        const selected = memberFilter === chip.key;
                        return (
                          <Pressable
                            key={chip.key}
                            onPress={() => setMemberFilter(chip.key)}
                            style={({ pressed }) => [
                              styles.filterChip,
                              {
                                backgroundColor: selected ? colors.primary : colors.surface,
                                borderColor: selected ? colors.primary : colors.border,
                              },
                              pressed && styles.pressed,
                            ]}>
                            <Text
                              style={[
                                Typography.chip12,
                                { color: selected ? colors.onPrimary : colors.textSecondary },
                              ]}>
                              {chip.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    {filteredPayments.length === 0 ? (
                      <View
                        style={[
                          styles.emptyMemberBox,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}>
                        <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                          Không có thành viên nào trong mục này.
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.memberList}>
                        {filteredPayments.map((item) => (
                          <PaymentMemberRow
                            key={item.id}
                            item={item}
                            isCurrentUser={item.userId === user?.id}
                            canConfirm={canManagePayments}
                            confirming={confirmingId === item.id}
                            disabled={Boolean(confirmingId)}
                            onConfirm={() => {
                              void handleConfirmPayment(item);
                            }}
                          />
                        ))}
                      </View>
                    )}
                  </>
                ) : (
                  <View
                    style={[
                      styles.emptyMemberBox,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                      Chưa có danh sách chia tiền cho trận này. Admin cần cập nhật tổng chi phí và
                      bấm Tính lại tiền sân sau khi điểm danh.
                    </Text>
                  </View>
                )}
              </View>

              {/* Admin Cost & Recalculate Controls */}
              {isAdmin ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <View style={styles.sectionHeader}>
                    <Text style={[Typography.section15, { color: colors.text }]}>
                      Quản lý chi phí (Admin)
                    </Text>
                    <Pressable
                      testID="open-cost-editor-btn"
                      onPress={handleOpenCostEditor}
                      hitSlop={6}
                      accessibilityRole="button"
                      style={({ pressed }) => pressed && styles.pressed}>
                      <Text style={[Typography.metaStrong13, { color: colors.primary }]}>
                        Sửa tổng chi phí
                      </Text>
                    </Pressable>
                  </View>

                  <AuthButton
                    label="Tính lại tiền sân"
                    variant="secondary"
                    onPress={() => void handleRecalculate()}
                    loading={recalculating}
                  />
                  <Text style={[Typography.headerSub11, { color: colors.textSecondary }]}>
                    Tự động chia tổng chi phí cho tổng số thành viên và khách đã check-in.
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>

      {/* Sticky Footer Action Bar matching Figma Footer */}
      {!loading && paymentsData ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom + 8, 30),
            },
          ]}>
          <View style={styles.footerInner}>
            {displayState === 'pending' && myPayment ? (
              effectiveCheckoutUrl ? (
                <>
                  <AuthButton
                    label="Mở app ngân hàng"
                    disabled={markingPaid}
                    onPress={() => void handleOpenBankApp()}
                  />
                  <Text
                    style={[Typography.small12, styles.footerCaption, { color: colors.textSecondary }]}>
                    Tự gạch nợ khi tiền về tài khoản admin
                  </Text>
                </>
              ) : (
                <>
                  <AuthButton
                    label="Đã chuyển khoản / Đưa tiền mặt"
                    onPress={() => void handleMarkPaid()}
                    loading={markingPaid}
                  />
                  <Text
                    style={[Typography.small12, styles.footerCaption, { color: colors.textSecondary }]}>
                    Người thu / Admin sẽ xác nhận sau khi nhận tiền
                  </Text>
                </>
              )
            ) : displayState === 'confirming' ? (
              <>
                <AuthButton
                  label={
                    myPayment?.status !== 'PAID' && effectiveCheckoutUrl
                      ? 'Mở lại app ngân hàng'
                      : 'Kiểm tra trạng thái ngay'
                  }
                  onPress={() => {
                    if (myPayment?.status !== 'PAID' && effectiveCheckoutUrl) {
                      void handleOpenBankApp();
                    } else {
                      void checkPaymentStatus(true);
                    }
                  }}
                  loading={!(myPayment?.status !== 'PAID' && effectiveCheckoutUrl) && pollingNow}
                />
                <Text
                  style={[Typography.small12, styles.footerCaption, { color: colors.textSecondary }]}>
                  Thường mất dưới 1 phút. Bạn có thể rời màn này.
                </Text>
              </>
            ) : displayState === 'confirmed' ? (
              <>
                <AuthButton label="Về Lịch đá" onPress={() => router.replace('/(tabs)')} />
                <Text
                  style={[Typography.small12, styles.footerCaption, { color: colors.textSecondary }]}>
                  {dateParts.slashDate !== '--/--'
                    ? `Đã gạch nợ buổi ${dateParts.slashDate}`
                    : 'Đã hoàn tất thanh toán trận đấu'}
                </Text>
              </>
            ) : (
              <>
                <AuthButton label="Quay lại trận đấu" onPress={() => router.back()} />
                <Text
                  style={[Typography.small12, styles.footerCaption, { color: colors.textSecondary }]}>
                  Theo dõi và xác nhận thanh toán theo từng thành viên
                </Text>
              </>
            )}
          </View>
        </View>
      ) : null}

      <FormPopupModal
        testID="cost-editor-modal"
        visible={showCostEditor}
        title="Sửa tổng chi phí"
        subtitle="Nhập tổng chi phí trận đấu (VND) để chia đều cho thành viên và khách đã check-in."
        errorMessage={costFormError}
        busy={savingCost}
        cancelLabel="Hủy"
        submitLabel="Lưu"
        onCancel={handleCloseCostEditor}
        onSubmit={() => void handleSaveTotalCost()}>
        <AuthInput
          testID="cost-editor-input"
          label="Tổng chi phí trận (VND)"
          placeholder="Ví dụ: 900000"
          value={costInput}
          onChangeText={(text) => {
            setCostInput(text);
            if (costFormError) setCostFormError(null);
          }}
          keyboardType="number-pad"
          editable={!savingCost}
          helperText="Hệ thống sẽ tự chia lại tiền sân theo danh sách đã điểm danh."
        />
      </FormPopupModal>

      <AlertPopupModal
        testID="payment-alert-modal"
        visible={Boolean(alertPopup)}
        variant={alertPopup?.variant ?? 'info'}
        title={alertPopup?.title ?? ''}
        message={alertPopup?.message}
        onClose={() => setAlertPopup(null)}
        retryLabel={alertPopup?.retryLabel}
        onRetry={alertPopup?.onRetry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
  },
  header: {
    overflow: 'hidden',
    paddingHorizontal: Spacing.screen,
  },
  pitchOverlay: {
    ...StyleSheet.absoluteFill,
    opacity: 0.16,
  },
  headerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: 16,
  },
  topBar: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  headerChip: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  heroAmountBlock: {
    gap: 2,
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    width: '100%',
    maxWidth: MaxContentWidth + Spacing.lg * 2,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  pendingGroup: {
    gap: Spacing.lg,
  },
  qrHeroOverlap: {
    marginTop: -30,
  },
  billHeroOverlap: {
    marginTop: -36,
  },
  noticeStack: {
    gap: Spacing.md,
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  card: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  billCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  stateIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  stateTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  inlineBtnsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 9,
  },
  billTotalRow: {
    borderTopWidth: BorderWidth.hairline,
  },
  billRightText: {
    flexShrink: 1,
    textAlign: 'right',
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sectionTitle: {
    flex: 1,
  },
  progressChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  summaryChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  filterRow: {
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: BorderWidth.default,
  },
  memberList: {
    gap: Spacing.sm,
  },
  emptyMemberBox: {
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    padding: Spacing.md,
  },
  footer: {
    borderTopWidth: BorderWidth.hairline,
    paddingTop: 12,
    paddingHorizontal: Spacing.lg,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: 8,
  },
  footerCaption: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
