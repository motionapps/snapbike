import { StyleSheet } from 'react-native';
import { colors, jobDetailColors, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailRow: {
    gap: 22,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.cardRaised,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  detailPill: {
    minWidth: 128,
    minHeight: 40,
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    backgroundColor: jobDetailColors.surface,
    borderColor: jobDetailColors.border,
  },
  pillPressed: {
    opacity: 0.7,
  },
  pillText: {
    color: colors.text,
    fontFamily: fonts.semiBold,
    fontSize: fontSize.small,
  },
  detailPillText: {
    fontSize: fontSize.body,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  detailTrack: {
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.cardRaised,
  },
  detailSegment: {
    height: 5,
    backgroundColor: jobDetailColors.border,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 2,
  },
  sheetTitle: {
    color: colors.textFaint,
    fontSize: fontSize.small,
    fontFamily: fonts.bold,
    letterSpacing: 1,
    textTransform: 'uppercase',
    padding: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  optionPressed: {
    backgroundColor: colors.cardRaised,
  },
  optionText: {
    fontSize: fontSize.body,
    flex: 1,
    color: colors.text,
    fontFamily: fonts.semiBold,
  },
});
