import React, { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { CircleAlert, Minus, Plus, X } from 'lucide-react-native';
import { iconFor } from '../modules';
import { colors, radius, spacing, touchTarget, type, createStyles } from '../theme';
import { AppImage } from './Media';

const FieldShell = ({ label, required, error, helper, children }) => (
  <View style={styles.field}>
    {label ? (
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
    ) : null}
    {children}
    {error ? (
      <View style={styles.errorRow} accessibilityLiveRegion="polite">
        <CircleAlert size={13} color={colors.danger} />
        <Text style={styles.errorText}>{error}</Text>
      </View>
    ) : helper ? (
      <Text style={styles.helper}>{helper}</Text>
    ) : null}
  </View>
);

export const FormField = ({ label, required, error, helper, multiline, prefix, style, onFocus, onBlur, ...inputProps }) => {
  // White field with a sand border that turns orange while focused.
  const [focused, setFocused] = useState(false);
  return (
    <FieldShell label={label} required={required} error={error} helper={helper}>
      <View
        style={[
          styles.inputBox,
          multiline && styles.inputBoxMultiline,
          focused && styles.inputBoxFocused,
          error && styles.inputBoxError,
          style,
        ]}
      >
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          style={[styles.input, multiline && styles.inputMultiline]}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.primaryBorder}
          cursorColor={colors.primaryText}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          accessibilityLabel={label}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
        />
      </View>
    </FieldShell>
  );
};

// Single choice rendered as wrapping chips.
// An option's icon: its own `icon`, or the category icon for `iconKind`
// ("activity", "listing", "shop", "interest", "post").
const optionIcon = (option, iconKind) => option.icon || (iconKind ? iconFor(iconKind, option.id) : null);

const ChoiceContent = ({ option, iconKind, selected }) => {
  const Icon = optionIcon(option, iconKind);
  return (
    <>
      {Icon ? <Icon size={14} color={selected ? colors.onPrimary : colors.textSecondary} /> : null}
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option.label}</Text>
    </>
  );
};

export const SelectField = ({ label, required, error, helper, options, value, onChange, iconKind }) => (
  <FieldShell label={label} required={required} error={error} helper={helper}>
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.choice, selected && styles.choiceSelected]}
            onPress={() => onChange(option.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
          >
            <ChoiceContent option={option} iconKind={iconKind} selected={selected} />
          </TouchableOpacity>
        );
      })}
    </View>
  </FieldShell>
);

export const MultiSelectField = ({ label, required, error, helper, options, values, onToggle, iconKind }) => (
  <FieldShell label={label} required={required} error={error} helper={helper}>
    <View style={styles.wrap}>
      {options.map((option) => {
        const selected = values.includes(option.id);
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.choice, selected && styles.choiceSelected]}
            onPress={() => onToggle(option.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
          >
            <ChoiceContent option={option} iconKind={iconKind} selected={selected} />
          </TouchableOpacity>
        );
      })}
    </View>
  </FieldShell>
);

export const SwitchRow = ({ label, description, value, onValueChange, disabled, icon: Icon }) => (
  <View style={styles.switchRow}>
    {Icon ? (
      <View style={styles.switchIcon}>
        <Icon size={18} color={colors.primaryText} />
      </View>
    ) : null}
    <View style={styles.flex}>
      <Text style={type.bodyStrong}>{label}</Text>
      {description ? <Text style={type.caption}>{description}</Text> : null}
    </View>
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      trackColor={{ false: colors.borderStrong, true: colors.successFill }}
      thumbColor={colors.white}
      accessibilityLabel={label}
    />
  </View>
);

// A number that can be typed, or nudged with - and +. Typed numbers count as
// soon as they are in range; a number out of range is brought into it when the
// field is left. `presets` adds quick picks such as 10, 20 and 50.
export const StepperField = ({ label, value, onChange, min = 0, max = 99, unit, helper, error, presets }) => {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const clamp = (n) => Math.min(max, Math.max(min, n));

  // Show changes made outside the box (the buttons, a quick pick, a reset).
  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  const step = (by) => {
    const next = clamp((Number.isFinite(value) ? value : min) + by);
    setText(String(next));
    onChange(next);
  };

  const onType = (raw) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits && Number(digits) > max) {
      setText(String(max));
      onChange(max);
      return;
    }
    setText(digits);
    if (digits && Number(digits) >= min) {
      onChange(Number(digits));
    }
  };

  const leave = () => {
    setFocused(false);
    const next = text ? clamp(Number(text)) : clamp(value);
    setText(String(next));
    if (next !== value) {
      onChange(next);
    }
  };

  const quickPicks = (presets || []).filter((n) => n >= min && n <= max);

  return (
    <FieldShell label={label} helper={helper || `From ${min} to ${max}.`} error={error}>
      <View style={styles.stepper}>
        <TouchableOpacity
          style={[styles.stepButton, value <= min && styles.stepButtonOff]}
          onPress={() => step(-1)}
          disabled={value <= min}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
        >
          <Minus size={18} color={colors.primaryText} strokeWidth={2.6} />
        </TouchableOpacity>
        <View style={[styles.stepBox, focused && styles.inputBoxFocused, error && styles.inputBoxError]}>
          <TextInput
            style={styles.stepInput}
            value={text}
            onChangeText={onType}
            onFocus={() => setFocused(true)}
            onBlur={leave}
            onSubmitEditing={leave}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={String(max).length}
            selectTextOnFocus
            selectionColor={colors.primaryBorder}
            cursorColor={colors.primaryText}
            accessibilityLabel={label}
          />
          {unit ? <Text style={styles.stepUnit}>{unit}</Text> : null}
        </View>
        <TouchableOpacity
          style={[styles.stepButton, styles.stepButtonPlus, value >= max && styles.stepButtonOff]}
          onPress={() => step(1)}
          disabled={value >= max}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
        >
          <Plus size={18} color={colors.onPrimary} strokeWidth={2.6} />
        </TouchableOpacity>
      </View>
      {quickPicks.length > 0 ? (
        <View style={[styles.wrap, styles.stepPresets]}>
          {quickPicks.map((n) => {
            const selected = n === value;
            return (
              <TouchableOpacity
                key={n}
                style={[styles.choice, selected && styles.choiceSelected]}
                onPress={() => {
                  setText(String(n));
                  onChange(n);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={unit ? `${n} ${unit}` : String(n)}
              >
                <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{n}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </FieldShell>
  );
};

// Picks photos from the device gallery as base64 data URIs, which the API
// uploads to image hosting when the form is saved. Already-hosted photos stay
// as their URLs.
export const ImagePickerField = ({ label, images, onChange, max = 4, helper, error }) => {
  const pick = () => {
    launchImageLibrary(
      { mediaType: 'photo', quality: 0.7, maxWidth: 1280, maxHeight: 1280, includeBase64: true, selectionLimit: max - images.length },
      (response) => {
      const picked = (response?.assets || [])
        .map((asset) => (asset.base64 ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}` : asset.uri))
        .filter(Boolean);
      if (picked.length > 0) {
        onChange([...images, ...picked].slice(0, max));
      }
      },
    );
  };

  return (
    <FieldShell label={label} helper={helper || `Up to ${max} photos.`} error={error}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageRow}>
        {images.map((uri, index) => (
          <View key={`${index}-${String(uri).slice(0, 64)}`}>
            <AppImage uri={uri} style={styles.imageThumb} label={`Photo ${index + 1}`} />
            <TouchableOpacity
              style={styles.imageRemove}
              onPress={() => onChange(images.filter((_, i) => i !== index))}
              accessibilityRole="button"
              accessibilityLabel={`Remove photo ${index + 1}`}
            >
              <X size={14} color={colors.onPrimary} />
            </TouchableOpacity>
          </View>
        ))}
        {images.length < max ? (
          <TouchableOpacity style={styles.imageAdd} onPress={pick} accessibilityRole="button" accessibilityLabel="Add photo">
            <Plus size={20} color={colors.textSecondary} />
            <Text style={styles.imageAddText}>Add</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </FieldShell>
  );
};

// A titled group of fields. The design keeps forms flat on the page, so this
// is spacing and a heading, not a card.
export const FormSection = ({ title, children }) => (
  <View style={styles.section}>
    {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
    {children}
  </View>
);

const styles = createStyles(() => ({
  flex: { flex: 1 },
  field: { marginTop: spacing.lg },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  required: { color: colors.danger },
  inputBox: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md + 2,
  },
  inputBoxFocused: { borderColor: colors.primary },
  inputBoxMultiline: { alignItems: 'flex-start' },
  inputBoxError: { borderColor: colors.danger },
  prefix: { ...type.bodyStrong, marginRight: spacing.xs },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: spacing.sm },
  inputMultiline: { minHeight: 110, paddingTop: spacing.md },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs },
  errorText: { ...type.caption, color: colors.danger, flex: 1 },
  helper: { ...type.caption, marginTop: spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { ...type.label, color: colors.text },
  choiceTextSelected: { color: colors.onPrimary },
  switchIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  switchRow: { minHeight: touchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonPlus: { backgroundColor: colors.primary },
  stepButtonOff: { opacity: 0.4 },
  stepBox: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  stepInput: { ...type.h2, minWidth: 48, textAlign: 'center', paddingVertical: spacing.xs },
  stepUnit: { ...type.body, color: colors.textSecondary },
  stepPresets: { marginTop: spacing.md },
  imageRow: { gap: spacing.md, paddingTop: spacing.xs, paddingRight: spacing.sm },
  imageThumb: { width: 88, height: 88, borderRadius: radius.md },
  imageRemove: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.dangerFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageAdd: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  imageAddText: { ...type.label, color: colors.textSecondary },
  section: { marginHorizontal: spacing.lg, marginTop: spacing.md },
  sectionTitle: { ...type.overline, marginTop: spacing.lg, marginBottom: -spacing.xs },
}));
