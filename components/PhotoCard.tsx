import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors } from '../lib/theme';
import { WEB_WIDE_MIN_WIDTH } from '../lib/webEdge';
import { styles } from './PhotoCard.styles';
import { ZoomableImageModal } from './ZoomableImageModal';

type Props = {
  uri: string | null;
  onTakePhoto: () => void;
  /** Omitted = no "Lägg till cykel manuellt" link. */
  onAddManually?: () => void;
  /** Shows a green check in place of the manual link once info was added by hand. */
  addedManually?: boolean;
};

export function PhotoCard({ uri, onTakePhoto, onAddManually, addedManually }: Props) {
  const { width, height } = useWindowDimensions();
  const [previewOpen, setPreviewOpen] = useState(false);
  // Computer screens: the whole photo centered in a full-width card, whose darker
  // background fills the sides. The empty card stays low.
  const wide = !!uri && width >= WEB_WIDE_MIN_WIDTH;
  const size = wide ? { aspectRatio: 32 / 9 } : { height: Math.round(height * 0.25) };

  return (
    <>
      <Pressable
        onPress={uri ? () => setPreviewOpen(true) : onTakePhoto}
        style={[styles.card, size]}
      >
        {uri ? (
          <>
            <Image
              source={{ uri }}
              style={StyleSheet.absoluteFill}
              contentFit={wide ? 'contain' : 'cover'}
              transition={250}
            />
            <Pressable onPress={onTakePhoto} hitSlop={10} style={styles.retakeBadge}>
              <Ionicons name="camera" size={16} color={colors.text} />
              <Text style={styles.retakeText}>Ta om</Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.empty}>
            <View style={styles.iconCircle}>
              <Ionicons name="camera-outline" size={30} color={colors.accentLight} />
            </View>
            <Text style={styles.emptyTitle}>Fota cykeln</Text>
            <Text style={styles.emptyHint}>Tryck för att öppna kameran</Text>
            {onAddManually ? (
              <Pressable onPress={onAddManually} hitSlop={10}>
                <Text style={styles.manualLink}>Lägg till cykel manuellt</Text>
              </Pressable>
            ) : addedManually ? (
              <View style={styles.manualDone}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={styles.manualDoneText}>Information tillagd manuellt</Text>
              </View>
            ) : null}
          </View>
        )}
      </Pressable>
      <ZoomableImageModal uri={previewOpen ? uri : null} onClose={() => setPreviewOpen(false)} />
    </>
  );
}
