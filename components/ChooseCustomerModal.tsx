import { View } from 'react-native';
import { CustomerButton } from './CustomerSection';
import { styles } from './CustomerSection.styles';
import { Dialog } from './Dialog';

type Props = {
  visible: boolean;
  onClose: () => void;
  onImportBooking: () => void;
  onFillIn: () => void;
};

/** Warning when Mottagning is marked Klar without a customer, with both ways to pick one. */
export function ChooseCustomerModal({ visible, onClose, onImportBooking, onFillIn }: Props) {
  return (
    <Dialog
      visible={visible}
      title="Välj kund"
      text="Ingen kund är vald. Välj en kund innan mottagningen markeras som klar."
      onClose={onClose}
    >
      {(closeThen) => (
        <View style={styles.buttons}>
          <CustomerButton
            icon="calendar-outline"
            label="Hämta bokning"
            onPress={() => closeThen(onImportBooking)}
          />
          <CustomerButton
            icon="person-add-outline"
            label="Fyll i kund"
            onPress={() => closeThen(onFillIn)}
          />
        </View>
      )}
    </Dialog>
  );
}
