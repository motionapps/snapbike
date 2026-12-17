import { Ionicons } from '@expo/vector-icons';
import { supplierDisplayName } from '@hermodex/shared/shared-helpers/supplier-helpers/supplier_display_name';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { productImageUrl } from '../lib/productSearch';
import { colors } from '../lib/theme';
import { NewProduct } from '../lib/types';
import { ProductMeta } from './ProductMeta';
import { styles } from './ProductResultCard.styles';

/** A product to pick, with its photo; only what the customer may see, so no purchase price. */
export function ProductResultCard({
  product,
  priceLabel = product.price > 0 ? `${product.price} kr` : '– kr',
  onPick,
  onRemove,
}: {
  product: NewProduct;
  /** Replaces the product's price, e.g. "+45 kr". */
  priceLabel?: string;
  onPick: () => void;
  onRemove?: () => void;
}) {
  // Remembers the url, so a list that reuses the card tries the next product's photo.
  const [failedUrl, setFailedUrl] = useState<string>();
  const imageUrl = productImageUrl(product);
  const rows = [
    { label: 'Leverantör', value: supplierDisplayName(product.supplier) },
    { label: 'Art.nr', value: product.articleNumber },
    { label: 'EAN', value: product.ean },
  ].filter(({ value }) => value);

  return (
    // The remove button is beside the card's button, not in it: a button can't hold another.
    <View style={styles.root}>
      <Pressable role="button" onPress={onPick} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        {imageUrl && imageUrl !== failedUrl ? (
          <View style={[styles.photoPanel, styles.photoLoaded]}>
            <Image
              source={imageUrl}
              style={styles.photo}
              contentFit="contain"
              onError={() => setFailedUrl(imageUrl)}
              accessibilityLabel={product.name}
            />
          </View>
        ) : (
          <View style={styles.photoPanel}>
            <Ionicons name="image-outline" size={28} color={colors.textFaint} />
            <Text style={styles.noPhoto}>Bild saknas</Text>
          </View>
        )}
        <View style={styles.details}>
          <Text style={[styles.name, onRemove && styles.nameBesideRemove]}>
            {product.quantity ? `${product.quantity} st ` : ''}
            {product.name.trim()}
          </Text>
          {rows.map(({ label, value }) => (
            <View key={label} style={styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
          <View style={styles.footer}>
            <View style={styles.meta}>
              <ProductMeta product={product} />
            </View>
            <Text style={styles.price}>{priceLabel}</Text>
          </View>
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          style={styles.remove}
          accessibilityLabel={`Ta bort ${product.name}`}
        >
          <Ionicons name="trash-outline" size={19} color={colors.danger} />
        </Pressable>
      ) : null}
    </View>
  );
}
