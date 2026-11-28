import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { ActionSheetIOS, Modal, Platform, Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { styles } from './StatusPill.styles';

export type Choice<K extends string> = {
  key: K;
  label: string;
  /** Coloured dot before the label. */
  dotColor?: string;
  /** Shows a check mark. */
  selected?: boolean;
  destructive?: boolean;
};

/**
 * A pick list sheet: the native action sheet on iOS, a themed modal sheet
 * elsewhere. Returns the opener and the element to render.
 */
export function useChoiceSheet<K extends string>(
  title: string,
  choices: Choice<K>[],
  onPick: (key: K) => void
): { open: () => void; sheet: React.ReactElement | null } {
  const [visible, setVisible] = useState(false);

  const open = useCallback(() => {
    if (Platform.OS === 'ios') {
      const labels = choices.map((c) => (c.selected ? `${c.label} ✓` : c.label));
      const destructiveIndex = choices.findIndex((c) => c.destructive);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title,
          options: [...labels, 'Avbryt'],
          cancelButtonIndex: labels.length,
          destructiveButtonIndex: destructiveIndex >= 0 ? destructiveIndex : undefined,
        },
        (index) => {
          const choice = choices[index];
          if (choice) onPick(choice.key);
        }
      );
    } else {
      setVisible(true);
    }
  }, [title, choices, onPick]);

  const sheet =
    Platform.OS === 'ios' ? null : (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{title}</Text>
            {choices.map((c) => (
              <Pressable
                key={c.key}
                onPress={() => {
                  setVisible(false);
                  onPick(c.key);
                }}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              >
                {c.dotColor ? <View style={[styles.dot, { backgroundColor: c.dotColor }]} /> : null}
                <Text style={[styles.optionText, c.destructive && { color: colors.danger }]}>{c.label}</Text>
                {c.selected ? <Ionicons name="checkmark" size={17} color={colors.accentLight} /> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    );

  return { open, sheet };
}
