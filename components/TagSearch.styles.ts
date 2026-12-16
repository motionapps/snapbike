import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // Shrinks before the nav overflows.
  box: {
    width: 140,
    flexShrink: 1,
    minWidth: 0,
    marginLeft: 'auto',
  },
  inputWrap: {
    minWidth: 0,
  },
  input: {
    flex: 0,
    width: '100%',
    paddingVertical: 6,
  },
  // Wider than the field, right edges in line.
  list: {
    left: 'auto',
    right: -13,
    width: 360,
    marginTop: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
