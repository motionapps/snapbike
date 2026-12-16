import { StyleSheet } from 'react-native';
import { colors, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.textFaint,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    paddingVertical: 6,
  },
  bannerText: {
    color: colors.text,
    fontSize: fontSize.small,
    fontFamily: fonts.bold,
    letterSpacing: 1.5,
  },
  wrap: {
    gap: 8,
  },
  wrapRight: {
    alignSelf: 'flex-end',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: 14,
  },
  // Phones: the buttons share the full width.
  buttonPhone: {
    flex: 1,
    paddingHorizontal: 10,
  },
  buttonPrimary: {
    backgroundColor: colors.accent,
  },
  buttonSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonPressed: {
    opacity: 0.7,
  },
  text: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: fontSize.emphasis,
    fontFamily: fonts.bold,
  },
  textPrimary: {
    color: colors.onAccent,
  },
  textSecondary: {
    color: colors.text,
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.small, fontFamily: fonts.regular,
    textAlign: 'center',
  },
});
