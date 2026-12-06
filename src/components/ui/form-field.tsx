import {
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export interface FormFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helper?: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  keyboardType?: KeyboardTypeOptions;
  editable?: boolean;
}

export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  helper,
  secureTextEntry = false,
  multiline = false,
  numberOfLines = 1,
  keyboardType = 'default',
  editable = true,
}: FormFieldProps) {
  const { palette } = useTheme();

  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: palette.textSoft }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.faint}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType}
        editable={editable}
        autoCapitalize="none"
        autoCorrect={false}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.textarea,
          {
            backgroundColor: palette.inputBg,
            borderColor: palette.border,
            color: palette.text,
            opacity: editable ? 1 : 0.55,
          },
        ]}
      />
      {helper ? (
        <Text style={[styles.helper, { color: palette.muted }]}>{helper}</Text>
      ) : null}
    </View>
  );
}

export interface SwitchRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
}

export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
  disabled = false,
}: SwitchRowProps) {
  const { palette } = useTheme();

  return (
    <View
      style={[
        styles.switchRow,
        { borderColor: palette.border, backgroundColor: palette.surfaceSoft },
      ]}
    >
      <View style={styles.switchMeta}>
        <Text style={[styles.switchLabel, { color: palette.text }]}>
          {label}
        </Text>
        {description ? (
          <Text style={[styles.helper, { color: palette.muted }]}>
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: palette.borderStrong, true: palette.accent }}
        thumbColor={palette.isDark ? '#F9FAFB' : '#FFFFFF'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 42,
  },
  textarea: {
    minHeight: 92,
    paddingTop: 10,
  },
  helper: {
    fontSize: 11,
    lineHeight: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  switchMeta: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});
