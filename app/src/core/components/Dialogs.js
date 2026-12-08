import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, CircleAlert, CircleCheck, X } from 'lucide-react-native';
import { errorMessage } from '../../api/apiClient';
import { REPORT_REASONS } from '../../data/catalog';
import { moderationRepository } from '../../data/repositories';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, motion, radius, shadow, spacing, touchTarget, type, createStyles } from '../theme';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { FormField } from './Form';

// ---- Toast -----------------------------------------------------------------

const ToastContext = createContext({ show: () => {} });

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  const show = useCallback(
    (message, tone = 'success') => {
      clearTimeout(timer.current);
      setToast({ message, tone });
      opacity.setValue(0);
      Animated.timing(opacity, { toValue: 1, duration: motion.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: motion.fast, useNativeDriver: true }).start(({ finished }) => {
          if (finished) {
            setToast(null);
          }
        });
      }, 2600);
    },
    [opacity],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  const value = useMemo(() => ({ show }), [show]);
  const Icon = toast?.tone === 'error' ? CircleAlert : CircleCheck;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <Animated.View
          style={[
            styles.toast,
            { opacity, transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
          ]}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
        >
          <Icon size={18} color={toast.tone === 'error' ? '#FFB4C0' : '#8FE3C0'} />
          <Text style={styles.toastText}>{toast.message}</Text>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

// ---- Modal transition ------------------------------------------------------
// Keeps a Modal mounted while it animates out, and drives a 0 -> 1 progress
// value on the native thread. The backdrop fades; the panel moves on its own.

const useModalTransition = (visible) => {
  const progress = useRef(new Animated.Value(0)).current;
  const [rendered, setRendered] = useState(visible);
  const hasOpened = useRef(false);
  if (visible && !rendered) {
    setRendered(true);
  }

  useEffect(() => {
    if (visible) {
      hasOpened.current = true;
      Animated.timing(progress, { toValue: 1, duration: motion.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      return;
    }
    if (!hasOpened.current) {
      return;
    }
    Animated.timing(progress, { toValue: 0, duration: motion.fast, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      },
    );
  }, [visible, progress]);

  return { rendered: visible || rendered, progress };
};

// ---- Confirm dialog --------------------------------------------------------

export const ConfirmDialog = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive,
  onConfirm,
  onCancel,
  busy,
}) => {
  const { rendered, progress } = useModalTransition(visible);
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });
  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onCancel} statusBarTranslucent>
      <Animated.View style={[styles.overlayCenter, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={cancelLabel} accessibilityRole="button" />
        <Animated.View style={[styles.dialog, { transform: [{ scale }] }]} accessibilityViewIsModal>
          <Text style={type.h2}>{title}</Text>
          {message ? <Text style={[type.body, styles.dialogMessage]}>{message}</Text> : null}
          <View style={styles.dialogActions}>
            <SecondaryButton label={cancelLabel} onPress={onCancel} disabled={busy} style={styles.flex} />
            <PrimaryButton
              label={confirmLabel}
              onPress={onConfirm}
              loading={busy}
              tone={destructive ? 'danger' : 'primary'}
              style={styles.flex}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

// ---- Bottom sheet ----------------------------------------------------------

export const BottomSheet = ({ visible, title, onClose, children, footer }) => {
  const insets = useSafeAreaInsets();
  const { rendered, progress } = useModalTransition(visible);
  // The sheet slides by exactly its own height once measured, so short and
  // tall sheets move at the same perceived speed.
  const height = useRef(new Animated.Value(Dimensions.get('window').height)).current;
  const translateY = useMemo(() => Animated.multiply(Animated.subtract(1, progress), height), [progress, height]);

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.overlayBottom}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
          </Animated.View>
          <Animated.View
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg), transform: [{ translateY }] }]}
            onLayout={(event) => height.setValue(event.nativeEvent.layout.height)}
            accessibilityViewIsModal
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={[type.h2, styles.flex]} accessibilityRole="header">
                {title}
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.sheetClose} accessibilityRole="button" accessibilityLabel="Close">
                <View style={styles.sheetCloseCircle}>
                  <X size={18} color={colors.textSecondary} />
                </View>
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
              {children}
            </ScrollView>
            {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ---- Action menu -----------------------------------------------------------

export const ActionMenu = ({ visible, title = 'Options', onClose, actions }) => (
  <BottomSheet visible={visible} title={title} onClose={onClose}>
    {actions.filter(Boolean).map((action) => {
      const color = action.destructive ? colors.danger : colors.text;
      return (
        <TouchableOpacity
          key={action.label}
          style={styles.menuItem}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={() => {
            onClose();
            action.onPress();
          }}
        >
          {action.icon ? <action.icon size={20} color={color} /> : null}
          <Text style={[type.bodyStrong, { color }]}>{action.label}</Text>
        </TouchableOpacity>
      );
    })}
  </BottomSheet>
);

// ---- Option list (single choice) -------------------------------------------

export const OptionList = ({ options, value, onChange }) => (
  <View style={styles.optionList} accessibilityRole="radiogroup">
    {options.map((option) => {
      const selected = option.id === value;
      return (
        <TouchableOpacity
          key={option.id}
          style={[styles.option, selected && styles.optionSelected]}
          onPress={() => onChange(option.id)}
          accessibilityRole="radio"
          accessibilityState={{ selected }}
          accessibilityLabel={option.label}
        >
          <View style={styles.flex}>
            <Text style={type.bodyStrong}>{option.label}</Text>
            {option.description ? <Text style={type.caption}>{option.description}</Text> : null}
          </View>
          <View style={[styles.radio, selected && styles.radioSelected]}>
            {selected ? <View style={styles.radioDot} /> : null}
          </View>
        </TouchableOpacity>
      );
    })}
  </View>
);

// ---- Report dialog ---------------------------------------------------------

const REPORT_NOUNS = {
  listing: 'listing',
  shop: 'shop',
  post: 'post',
  comment: 'comment',
  activity: 'activity',
  user: 'profile',
  conversation: 'conversation',
};

export const ReportDialog = ({ visible, targetType, targetId, onClose }) => {
  const toast = useToast();
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState(null);
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setReason(null);
      setDetails('');
      setError(null);
      setAlsoBlock(false);
      setBusy(false);
    }
  }, [visible]);

  const submit = async () => {
    if (!reason) {
      setError('Choose a reason so we know what to look at.');
      return;
    }
    setBusy(true);
    try {
      const message = await moderationRepository.report({ targetType, targetId, reason, details });
      if (targetType === 'user' && alsoBlock) {
        await moderationRepository.blockUser(targetId);
      }
      onClose();
      toast.show(
        targetType === 'user' && alsoBlock ? 'Reported and blocked. Our team will review this report.' : message || 'Thanks. Our team will review this report.',
      );
    } catch (e) {
      toast.show(errorMessage(e, 'Could not send the report. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      title={`Report ${REPORT_NOUNS[targetType] || 'content'}`}
      onClose={onClose}
      footer={<PrimaryButton label="Submit report" onPress={submit} loading={busy} tone="danger" />}
    >
      <Text style={[type.body, styles.reportIntro]}>Why are you reporting this? We won't tell them who reported.</Text>
      <OptionList
        options={REPORT_REASONS}
        value={reason}
        onChange={(id) => {
          setReason(id);
          setError(null);
        }}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <FormField
        label="Details (optional)"
        value={details}
        onChangeText={setDetails}
        placeholder="Anything that would help a moderator"
        multiline
        maxLength={300}
      />
      {targetType === 'user' ? (
        <TouchableOpacity
          style={styles.checkRow}
          onPress={() => setAlsoBlock((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: alsoBlock }}
          accessibilityLabel="Also block this user"
        >
          <View style={[styles.checkbox, alsoBlock && styles.checkboxOn]}>
            {alsoBlock ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
          </View>
          <Text style={type.bodyStrong}>Also block this user</Text>
        </TouchableOpacity>
      ) : null}
    </BottomSheet>
  );
};

// ---- Block dialog ----------------------------------------------------------

export const BlockUserDialog = ({ visible, user, onClose, onBlocked }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!user) {
    return null;
  }
  return (
    <ConfirmDialog
      visible={visible}
      title={`Block ${user.displayName}?`}
      message="They will not be able to message you, and their profile, listings, posts and activities will be hidden from you. Any connection between you is removed. You can unblock them in Privacy settings."
      confirmLabel="Block"
      destructive
      onCancel={onClose}
      busy={busy}
      onConfirm={async () => {
        setBusy(true);
        try {
          await moderationRepository.blockUser(user.id);
          onClose();
          toast.show(`${user.displayName} is blocked.`);
          if (onBlocked) {
            onBlocked();
          }
        } catch (e) {
          toast.show(errorMessage(e, `Could not block ${user.displayName}. Please try again.`), 'error');
        } finally {
          setBusy(false);
        }
      }}
    />
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.toast,
    ...shadow.raised,
  },
  toastText: { color: colors.onPrimary, fontSize: 13, lineHeight: 18, fontWeight: '500', flex: 1 },
  overlayCenter: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, ...shadow.raised },
  dialogMessage: { marginTop: spacing.sm },
  dialogActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  overlayBottom: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...shadow.raised,
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, marginTop: spacing.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.xs },
  sheetClose: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  sheetCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  sheetFooter: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  menuItem: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionList: { gap: spacing.sm },
  option: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  checkRow: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  reportIntro: { marginBottom: spacing.sm },
  errorText: { ...type.caption, color: colors.danger, marginTop: spacing.xs },
}));
