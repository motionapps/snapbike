import { StyleProp, Text, TextStyle } from 'react-native';
import { styles } from './MarkedText.styles';

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A transcript with the words that filled in the bike info marked. */
export function MarkedText({
  text,
  words,
  style,
}: {
  text: string;
  words: string[];
  style?: StyleProp<TextStyle>;
}) {
  const parts =
    words.length > 0
      ? text.split(new RegExp(`(${words.map(escapeRegex).join('|')})`, 'gi'))
      : [text];
  // split() with one group puts the marked words at the odd positions.
  return (
    <Text style={style} selectable>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <Text key={index} style={styles.mark}>
            {part}
          </Text>
        ) : (
          part
        )
      )}
    </Text>
  );
}
