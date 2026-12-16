import { Text } from 'react-native';
import { NewProduct, Product } from '../lib/types';
import { styles } from './ProductMeta.styles';

const PRODUCT_LABELS: Record<NonNullable<Product['label']>, string> = {
  samma: 'Samma modell',
  likvärdig: 'Likvärdigt alternativ',
  billigare: 'Billigare alternativ',
};

/** "Samma modell · I lager" under a product's name; nothing when neither is known. */
export function ProductMeta({ product }: { product: NewProduct }) {
  if (!product.label && product.stock === undefined) return null;
  return (
    <Text style={styles.meta}>
      {product.label ? PRODUCT_LABELS[product.label] : null}
      {product.label && product.stock !== undefined ? ' · ' : null}
      {product.stock !== undefined ? (
        <Text style={product.stock > 0 ? styles.inStock : styles.orderItem}>
          {product.stock > 0 ? 'I lager' : 'Beställningsvara'}
        </Text>
      ) : null}
    </Text>
  );
}
