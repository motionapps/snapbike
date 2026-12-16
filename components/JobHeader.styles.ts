import { StyleSheet } from 'react-native';
import { colors, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  headerShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.16)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 20,
  },
  edit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  editPressed: {
    opacity: 0.6,
  },
  tag: {
    backgroundColor: colors.cardRaised,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.accentLight,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  tagText: {
    color: colors.accentLight,
    fontFamily: fonts.displayExtraBold,
    fontSize: 32,
    fontVariant: ['tabular-nums'],
  },
  info: {
    flex: 1,
    gap: 8,
  },
  name: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 28,
    lineHeight: 34,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 6,
  },
  bikeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  detail: {
    flexShrink: 1,
    fontSize: 16,
    fontFamily: fonts.regular,
  },
  warningPill: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  lightBackground: {
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
  },
  warning: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: fontSize.body,
    lineHeight: 18,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
  },
});
