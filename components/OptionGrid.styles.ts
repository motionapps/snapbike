import { StyleSheet } from 'react-native';
import { colors, fontSize, fonts, radius } from '../lib/theme';

export const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 4,
  },
  cell: {
    width: '50%',
    padding: 4,
  },
  button: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  buttonSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  buttonHighlighted: {
    borderColor: colors.text,
  },
  buttonPressed: {
    opacity: 0.7,
  },
  mark: {
    width: 18,
    alignItems: 'center',
  },
  label: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
  },
  labelSelected: {
    color: colors.onAccent,
    fontFamily: fonts.bold,
  },
});
