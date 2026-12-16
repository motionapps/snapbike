import { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Dialog } from './Dialog';
import { styles } from './Dialog.styles';

export type Message = {
  title: string;
  text: string;
  /** Makes it a question: this button runs the action, Avbryt only closes. */
  confirm?: { label: string; onPress: () => void };
};

export const MIC_DENIED: Message = {
  title: 'Mikrofon',
  text: 'Ge appen tillgång till mikrofonen i Inställningar.',
};
export const CAMERA_DENIED: Message = {
  title: 'Kamera',
  text: 'Ge appen tillgång till kameran i Inställningar.',
};

/**
 * Shows a message or asks a question; null hides it. Render it inside the modal
 * it belongs to, if any: iOS can't show it on top from the outside.
 */
export function MessageDialog({ message, onClose }: { message: Message | null; onClose: () => void }) {
  // Keeps the text while the dialog fades out.
  const shown = useRef(message);
  if (message) shown.current = message;
  const { title = '', text = '', confirm } = shown.current ?? {};

  return (
    <Dialog visible={message !== null} title={title} text={text} onClose={onClose}>
      {(closeThen) => (
        <View style={styles.buttons}>
          {confirm ? (
            <Pressable onPress={onClose} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.buttonText}>Avbryt</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => (confirm ? closeThen(confirm.onPress) : onClose())}
            style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}
          >
            <Text style={[styles.buttonText, styles.primaryText]}>{confirm?.label ?? 'OK'}</Text>
          </Pressable>
        </View>
      )}
    </Dialog>
  );
}
