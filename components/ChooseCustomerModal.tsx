import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { styles } from './ChooseCustomerModal.styles';
import { CustomerSection } from './CustomerSection';

type Props = {
  visible: boolean;
  onClose: () => void;
  onImportBooking: () => void;
  onDropIn: () => void;
};

/** Warning when Mottagning is marked Klar without a customer, with both ways to pick one. */
export function ChooseCustomerModal({ visible, onClose, onImportBooking, onDropIn }: Props) {
  // iOS can't present the next modal until this one is fully dismissed.
  const afterDismiss = useRef<(() => void) | null>(null);
  const closeThen = (action: () => void) => {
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
            <Text style={styles.heading}>Välj kund</Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityLabel="Stäng">
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>
          <Text style={styles.text}>Ingen kund är vald. Välj en kund innan mottagningen markeras som klar.</Text>
          <CustomerSection
            customer={null}
            onImportBooking={() => closeThen(onImportBooking)}
            onDropIn={() => closeThen(onDropIn)}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
