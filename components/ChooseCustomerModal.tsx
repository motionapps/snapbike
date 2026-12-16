import { CustomerSection } from './CustomerSection';
import { Dialog } from './Dialog';

type Props = {
  visible: boolean;
  onClose: () => void;
  onImportBooking: () => void;
  onDropIn: () => void;
};

/** Warning when Mottagning is marked Klar without a customer, with both ways to pick one. */
export function ChooseCustomerModal({ visible, onClose, onImportBooking, onDropIn }: Props) {
  return (
    <Dialog
      visible={visible}
      title="Välj kund"
      text="Ingen kund är vald. Välj en kund innan mottagningen markeras som klar."
      onClose={onClose}
    >
      {(closeThen) => (
        <CustomerSection
          customer={null}
          onImportBooking={() => closeThen(onImportBooking)}
          onDropIn={() => closeThen(onDropIn)}
        />
      )}
    </Dialog>
  );
}
