import { X } from 'lucide-react-native';
import type { PropsWithChildren, ReactNode } from 'react';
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

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export type BottomSheetModalProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  maxHeightPercent?: `${number}%`;
  dismissible?: boolean;
}>;

export function BottomSheetModal({
  visible,
  title,
  subtitle,
  onClose,
  footer,
  children,
  maxHeightPercent = '86%',
  dismissible = true,
}: BottomSheetModalProps) {
  const { palette } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (dismissible) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
          <Pressable
            style={styles.dismissArea}
            onPress={() => {
              if (dismissible) onClose();
            }}
          />
          <View
            style={[
              styles.sheet,
              {
                maxHeight: maxHeightPercent,
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <View
              style={[styles.handle, { backgroundColor: palette.borderStrong }]}
            />

            <View
              style={[styles.header, { borderBottomColor: palette.divider }]}
            >
              <View style={styles.headerText}>
                <Text
                  numberOfLines={1}
                  style={[styles.title, { color: palette.text }]}
                >
                  {title}
                </Text>
                {subtitle ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.subtitle, { color: palette.muted }]}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {dismissible ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="关闭弹窗"
                  hitSlop={8}
                  onPress={onClose}
                  style={[
                    styles.closeBtn,
                    { backgroundColor: palette.surfaceSoft },
                  ]}
                >
                  <X size={16} color={palette.muted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
            >
              {children}
            </ScrollView>

            {footer ? (
              <View
                style={[styles.footer, { borderTopColor: palette.divider }]}
              >
                {footer}
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingBottom: 18,
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: radii.full,
    marginTop: 10,
    marginBottom: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
  },
});
