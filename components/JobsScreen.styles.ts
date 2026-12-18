import { StyleSheet } from 'react-native';
import { colors, gutter, inset, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  // In the list, whose gap adds to the last row's bottom padding.
  header: {
    paddingTop: 16,
    marginBottom: -12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    paddingHorizontal: inset - gutter,
    paddingBottom: 14,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontFamily: fonts.displayExtraBold,
  },
  subtitle: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    color: colors.textFaint,
  },
  newJob: {
    marginLeft: 'auto',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  newJobText: {
    color: colors.onAccent,
    fontFamily: fonts.bold,
    fontSize: fontSize.body,
  },
  filterRow: {
    flexDirection: 'row',
    // On a phone the dropdown buttons go on their own row.
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: inset - gutter,
    paddingBottom: 10,
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterText: {
    color: colors.textSecondary,
    fontFamily: fonts.semiBold,
    fontSize: fontSize.body,
  },
  filterTextActive: {
    color: colors.onAccent,
  },
  dropdownButtons: {
    marginLeft: 'auto',
    maxWidth: '100%',
    flexDirection: 'row',
    gap: 8,
  },
  sortButton: {
    flexShrink: 1,
    minWidth: 0,
  },
  sortText: {
    flexShrink: 1,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  gridRow: {
    gap: 12,
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: inset - gutter,
    paddingBottom: 14,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  searchMain: {
    flex: 7,
  },
  searchTag: {
    flex: 3,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    paddingVertical: 10,
    fontSize: fontSize.body, fontFamily: fonts.regular,
  },
  errorBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginHorizontal: inset - gutter,
    marginBottom: 12,
    backgroundColor: 'rgba(196, 79, 91, 0.1)',
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(196, 79, 91, 0.35)',
    padding: 12,
  },
  errorText: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    flex: 1,
    color: colors.danger,
  },
  listWrap: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: gutter,
    paddingBottom: 24,
    gap: 12,
  },
  empty: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 80,
  },
  emptyText: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    color: colors.textFaint,
  },
});
