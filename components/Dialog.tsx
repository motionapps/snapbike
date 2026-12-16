import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useRef } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { styles } from './Dialog.styles';

type CloseThen = (action: () => void) => void;

type Props = {
  visible: boolean;
  title: string;
  text: string;
  onClose: () => void;
  /** The choices; closeThen closes the dialog before it runs the action. */
  children: (closeThen: CloseThen) => ReactNode;
};

/** A small message card with its choices; the app never uses the system's or the browser's own. */
export function Dialog({ visible, title, text, onClose, children }: Props) {
  // iOS can't present the next modal until this one is fully dismissed.
  const afterDismiss = useRef<(() => void) | null>(null);
  const closeThen: CloseThen = (action) => {
    if (Platform.OS === 'ios') afterDismiss.current = action;
    onClose();
    if (Platform.OS !== 'ios') action();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={() => {
        const action = afterDismiss.current;
        afterDismiss.current = null;
        action?.();
      }}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Taps inside the card don't reach the backdrop. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.header}>
            <Ionicons name="warning" size={20} color={colors.warning} />
            <Text style={styles.heading}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityLabel="Stäng">
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>
          <Text style={styles.text}>{text}</Text>
          {children(closeThen)}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
