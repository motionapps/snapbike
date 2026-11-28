import { Ionicons } from '@expo/vector-icons';
import { getItemLink } from '@hermodex/shared/shared-helpers/supplier-helpers/supplier_item_link';
import { ReactNode, useState, useSyncExternalStore } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleProp, Text, View, ViewStyle } from 'react-native';
import { confirmDestructive } from '../lib/confirm';
import { findInStock, getInStockStatus, subscribeInStock } from '../lib/inStockCache';
import { productImageUrl } from '../lib/productSearch';
import { colors } from '../lib/theme';
import { Product } from '../lib/types';
import { ImagePreviewModal } from './ImagePreviewModal';
import { PartOrderSection, PartStateLabel } from './PartOrders';
import { styles } from './ProductDetail.styles';

/**
 * A product row's content, tappable: opens the product's details. The part
 * state (Väntar på del / Del har kommit) follows when the product is marked.
 */
export function ProductLine({
  product,
  onRemove,
  style,
  children,
}: {
  product: Product;
  /** Shows the Ta bort button in the details. */
  onRemove?: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.line, style, pressed && styles.pressed]}
      >
        <View style={styles.lineText}>{children}</View>
        <PartStateLabel productId={product.id} />
      </Pressable>
      <ProductDetailModal
        product={open ? product : null}
        onRemove={onRemove}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** Everything we know about a product on a job, with its links and stock in our store. */
function ProductDetailModal({
  product,
  onRemove,
  onClose,
}: {
  /** null hides the modal. */
  product: Product | null;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const inStockStatus = useSyncExternalStore(subscribeInStock, getInStockStatus);

  // A product saved before it kept its supplier gets it from the in-stock list.
  const stocked = product?.articleNumber ? findInStock(product.articleNumber) : undefined;
  const supplier = product?.supplier ?? stocked?.supplier?.name;
  const ean = product?.ean ?? (stocked?.ean || undefined);
  const imageUrl = product
    ? productImageUrl({ ...product, supplier, ean, hasImage: product.hasImage ?? stocked?.hasImage })
    : undefined;
  const supplierUrl =
    supplier && (ean || product?.articleNumber)
      ? getItemLink(supplier, ean ?? '', product?.articleNumber ?? '')
      : null;

  // Our stock: the in-stock list now; before it has loaded, what the product was saved with.
  const inStock =
    product?.articleNumber && inStockStatus.state === 'ready'
      ? stocked !== undefined
      : product?.stock !== undefined
        ? product.stock > 0
        : undefined;

  const remove = () => {
    if (!product || !onRemove) return;
    confirmDestructive('Ta bort produkt', `Ta bort ${product.name} från jobbet?`, 'Ta bort', () => {
      onClose();
      onRemove();
    });
  };

  return (
    <Modal visible={product !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Taps inside the card don't reach the backdrop. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.heading}>Produkt</Text>
            {onRemove ? (
              <Pressable onPress={remove} style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                <Text style={styles.removeLabel}>Ta bort</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityLabel="Stäng">
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>
          {product ? (
            <ScrollView contentContainerStyle={styles.content}>
              <Text style={styles.name} selectable>
                {product.name}
              </Text>
              <View style={styles.grid}>
                <Field label="Artikelnummer" value={product.articleNumber} />
                <Field label="EAN" value={ean} />
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Lagerstatus</Text>
                  <Text
                    style={[styles.fieldValue, inStock === undefined ? null : inStock ? styles.inStock : styles.notInStock]}
                  >
                    {inStock === undefined ? '–' : inStock ? 'I lager' : 'Inte i lager'}
                  </Text>
                </View>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Bild</Text>
                  {imageUrl ? (
                    <Text style={styles.link} onPress={() => setPreviewUri(imageUrl)}>
                      Visa bild
                    </Text>
                  ) : (
                    <Text style={styles.fieldValue}>–</Text>
                  )}
                </View>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Leverantörens sida</Text>
                  {supplierUrl ? (
                    <Text style={styles.link} onPress={() => void Linking.openURL(supplierUrl)}>
                      Öppna hos leverantören
                    </Text>
                  ) : (
                    <Text style={styles.fieldValue}>–</Text>
                  )}
                </View>
              </View>
              <View style={styles.divider} />
              <PartOrderSection productId={product.id} />
            </ScrollView>
          ) : null}
        </Pressable>
      </Pressable>
      <ImagePreviewModal uri={previewUri} onClose={() => setPreviewUri(null)} />
    </Modal>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue} selectable>
        {value || '–'}
      </Text>
    </View>
  );
}
