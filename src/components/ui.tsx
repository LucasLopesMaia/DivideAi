import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  type TextProps,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
  type StyleProp,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors, fonts, gradients, radius, shadow } from '../lib/theme';

export function tap(kind: 'light' | 'success' | 'warning' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else
      Haptics.notificationAsync(
        kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      );
  } catch {}
}

/* ---------- text ---------- */

type TProps = TextProps & { variant?: 'title' | 'h1' | 'h2' | 'body' | 'label' | 'caption' | 'money'; color?: string };

export function T({ variant = 'body', color, style, ...rest }: TProps) {
  return <Text {...rest} style={[textStyles[variant], color ? { color } : null, style]} />;
}

const textStyles = StyleSheet.create({
  title: { fontFamily: fonts.displayBold, fontSize: 34, color: colors.ink, letterSpacing: -0.5 },
  h1: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  h2: { fontFamily: fonts.display, fontSize: 19, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  label: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft, textTransform: 'uppercase', letterSpacing: 0.6 },
  caption: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.inkSoft },
  money: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.ink },
});

/* ---------- pressable with bounce ---------- */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Bouncy({ style, children, onPressIn, onPressOut, ...rest }: PressableProps & { style?: StyleProp<ViewStyle> }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        Animated.spring(scale, { toValue: 0.95, useNativeDriver: Platform.OS !== 'web', speed: 50, bounciness: 0 }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 20, bounciness: 10 }).start();
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

/* ---------- buttons ---------- */

type ButtonProps = {
  title: string;
  onPress?: () => void;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'mint';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style, small }: ButtonProps) {
  const content = (
    <View style={[styles.btnInner, small && { paddingVertical: 10, paddingHorizontal: 14 }]}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'mint' ? '#fff' : colors.primary} />
      ) : (
        <>
          {icon ? <Text style={{ fontSize: small ? 15 : 18 }}>{icon}</Text> : null}
          <Text
            style={[
              styles.btnText,
              small && { fontSize: 14 },
              variant === 'secondary' && { color: colors.primary },
              variant === 'ghost' && { color: colors.inkSoft },
              variant === 'danger' && { color: colors.red },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </View>
  );
  const gradient = variant === 'primary' ? gradients.hero : variant === 'mint' ? gradients.mint : null;
  return (
    <Bouncy
      onPress={() => {
        if (disabled || loading) return;
        tap();
        onPress?.();
      }}
      style={[{ opacity: disabled ? 0.5 : 1, borderRadius: radius.md }, style]}
    >
      {gradient ? (
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.btn, shadow]}>
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.btn,
            variant === 'secondary' && { backgroundColor: '#EDE7FF' },
            variant === 'danger' && { backgroundColor: '#FFE8EE' },
          ]}
        >
          {content}
        </View>
      )}
    </Bouncy>
  );
}

/* ---------- cards / layout ---------- */

export function Card({ style, children, onPress }: { style?: StyleProp<ViewStyle>; children: React.ReactNode; onPress?: () => void }) {
  if (onPress) {
    return (
      <Bouncy onPress={onPress} style={[styles.card, style]}>
        {children}
      </Bouncy>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ style, children, gap = 10 }: { style?: StyleProp<ViewStyle>; children: React.ReactNode; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Avatar({ emoji, color, size = 40, ring }: { emoji: string; color: string; size?: number; ring?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color + '26',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: ring ? 2.5 : 0,
        borderColor: color,
      }}
    >
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color = colors.primary,
  icon,
  onLongPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: string;
  onLongPress?: () => void;
}) {
  return (
    <Bouncy
      onPress={() => {
        tap();
        onPress?.();
      }}
      onLongPress={onLongPress}
      style={[
        styles.chip,
        selected ? { backgroundColor: color, borderColor: color } : { backgroundColor: '#fff', borderColor: colors.line },
      ]}
    >
      {icon ? <Text style={{ fontSize: 16 }}>{icon}</Text> : null}
      <Text style={[styles.chipText, { color: selected ? '#fff' : colors.ink }]}>{label}</Text>
    </Bouncy>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? <T variant="label">{label}</T> : null}
      <TextInput
        placeholderTextColor="#ABA3C9"
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[styles.input, focused && { borderColor: colors.primary, backgroundColor: '#fff' }, style]}
      />
    </View>
  );
}

/* ---------- headers ---------- */

export function HeroHeader({
  children,
  onBack,
  right,
  colorsOverride,
}: {
  children?: React.ReactNode;
  onBack?: () => void;
  right?: React.ReactNode;
  colorsOverride?: readonly [string, string, ...string[]];
}) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={colorsOverride ?? gradients.hero}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { paddingTop: insets.top + 10 }]}
    >
      <View style={styles.blob1} />
      <View style={styles.blob2} />
      {(onBack || right) && (
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          {onBack ? <IconButton icon="←" onPress={onBack} light /> : <View />}
          {right}
        </Row>
      )}
      {children}
    </LinearGradient>
  );
}

export function SimpleHeader({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.simpleHeader, { paddingTop: insets.top + 8 }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row>
          {onBack ? <IconButton icon="←" onPress={onBack} /> : null}
          <T variant="h1" numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </T>
        </Row>
        {right}
      </Row>
    </View>
  );
}

export function IconButton({ icon, onPress, light, label }: { icon: string; onPress?: () => void; light?: boolean; label?: string }) {
  return (
    <Bouncy
      onPress={() => {
        tap();
        onPress?.();
      }}
      accessibilityLabel={label}
      style={[styles.iconBtn, light ? { backgroundColor: 'rgba(255,255,255,0.22)' } : { backgroundColor: '#EDE7FF' }]}
    >
      <Text style={{ fontSize: 20, color: light ? '#fff' : colors.primary, fontFamily: fonts.bodyBlack }}>{icon}</Text>
    </Bouncy>
  );
}

/* ---------- bottom sheet ---------- */

export function Sheet({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.grabber} />
          {title ? (
            <T variant="h1" style={{ marginBottom: 14 }}>
              {title}
            </T>
          ) : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------- toast ---------- */

type ToastMsg = { id: number; text: string; kind: 'ok' | 'error' };
let pushToast: ((t: ToastMsg) => void) | null = null;
let toastId = 0;

export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  pushToast?.({ id: ++toastId, text, kind });
}

export function ToastHost() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  useEffect(() => {
    pushToast = (t) => {
      setMsg(t);
      anim.setValue(0);
      Animated.sequence([
        Animated.spring(anim, { toValue: 1, useNativeDriver: true, bounciness: 8 }),
        Animated.delay(2200),
        Animated.timing(anim, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start(({ finished }) => finished && setMsg(null));
    };
    return () => {
      pushToast = null;
    };
  }, [anim]);
  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        {
          top: insets.top + 12,
          backgroundColor: msg.kind === 'error' ? colors.red : colors.ink,
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
        },
      ]}
    >
      <Text style={styles.toastText}>{msg.text}</Text>
    </Animated.View>
  );
}

export function Empty({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24, gap: 8 }}>
      <Text style={{ fontSize: 56 }}>{emoji}</Text>
      <T variant="h2" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {text ? (
        <T variant="caption" style={{ textAlign: 'center', fontSize: 14 }}>
          {text}
        </T>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { borderRadius: radius.md, overflow: 'hidden' },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, paddingHorizontal: 20 },
  btnText: { fontFamily: fonts.bodyBlack, fontSize: 16, color: '#fff' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, ...shadow, shadowOpacity: 0.07 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5 },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 14 },
  input: {
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: '#FBFAFF',
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    color: colors.ink,
  },
  hero: { paddingHorizontal: 20, paddingBottom: 26, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, overflow: 'hidden' },
  blob1: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.10)', top: -60, right: -50 },
  blob2: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,201,60,0.22)', bottom: -50, left: -30 },
  simpleHeader: { paddingHorizontal: 20, paddingBottom: 12, backgroundColor: colors.bg },
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(30,20,66,0.45)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: 20, paddingTop: 10, maxHeight: '88%' },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 14 },
  toast: { position: 'absolute', left: 20, right: 20, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 18, zIndex: 999, ...shadow },
  toastText: { color: '#fff', fontFamily: fonts.bodyBold, fontSize: 15, textAlign: 'center' },
});
