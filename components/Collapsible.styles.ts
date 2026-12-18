import { StyleSheet } from 'react-native';
import { colors, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  // Above what follows, so suggestions float over it.
  root: {
    zIndex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  headerTexts: {
    flex: 1,
    gap: 2,
  },
  headerText: {
    fontSize: fontSize.body,
    color: colors.text,
    fontFamily: fonts.semiBold,
  },
  headerDetail: {
    color: colors.ok,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
  },
  chevron: {
    width: 18,
    height: 18,
  },
  body: {
    overflow: 'hidden',
  },
  bodyOpen: {
    overflow: 'visible',
  },
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    marginBottom: 4,
    backgroundColor: colors.border,
  },
});
