import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { productCardColumns } from '../lib/cardColumns';
import { searchPart } from '../lib/prices';
import { productFromSearch, searchProducts } from '../lib/productSearch';
import { colors } from '../lib/theme';
import { NewProduct, StandardProduct } from '../lib/types';
import { styles } from './AddProductModal.styles';
import { webPage, webScroll, webScrollContent } from '../lib/webEdge';
import { FitPressable } from './FitPressable';
import { ProductResultCard } from './ProductResultCard';

type Props = {
  visible: boolean;
  /** The price model part the job is about: only its product groups are searched. */
  partId: string | undefined;
  /** The task's standard products (assets/price-model), shown as one-tap chips. */
  standardProducts: StandardProduct[];
  onClose: () => void;
  onAdd: (product: NewProduct) => void;
};

const NO_GROUPS: string[] = [];

export function AddProductModal({ visible, partId, standardProducts, onClose, onAdd }: Props) {
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [allGroups, setAllGroups] = useState(false);
  const [results, setResults] = useState<NewProduct[]>([]);
  const [searching, setSearching] = useState(false);
  /** A search has finished, so an empty list means no hits. */
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** The list's own width: the sheet is narrower than the window on iPad. */
  const [listWidth, setListWidth] = useState(0);
  const columns = productCardColumns(listWidth);

  const part = searchPart(partId);
  const groups = part && !allGroups ? part.bidexCodes : NO_GROUPS;

  // 300 ms after the last keystroke; a newer search cancels the older one.
  // In a group the empty field lists all of it.
  useEffect(() => {
    const q = query.trim();
    setError(null);
    setSearched(false);
    if (!visible || q.length === 1 || (!q && groups.length === 0)) {
      setResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(
      () => {
        searchProducts({ query: q, groups, inStockOnly }, controller.signal)
          .then((products) => {
            if (controller.signal.aborted) return;
            setResults(products.map(productFromSearch));
            setSearched(true);
          })
          .catch((err: Error) => {
            if (controller.signal.aborted) return;
            setResults([]);
            setError(err.message);
          })
          .finally(() => {
            if (!controller.signal.aborted) setSearching(false);
          });
      },
      q ? 300 : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [visible, query, groups, inStockOnly]);

  const reset = () => {
    setQuery('');
    setName('');
    setPrice('');
    setAllGroups(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const addProduct = (product: NewProduct) => {
    onAdd(product);
    reset();
  };

  // Manual entry: the name field, or the search text if no name was typed.
  const manualName = name.trim() || query.trim();
  const showAddButton = Boolean(query.trim() || name.trim() || price.trim());

  const add = () => {
    if (!manualName) return;
    addProduct({ name: manualName, price: Number(price.replace(',', '.')) || 0 });
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={[styles.sheet, webPage]}>
        <View style={styles.header}>
          <Text style={styles.heading}>Lägg till produkt</Text>
          <Pressable onPress={close} hitSlop={8} style={styles.close}>
            <Ionicons name="close" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
        {standardProducts.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.commonScroll}
          contentContainerStyle={styles.commonContent}
        >
          {standardProducts.map((product) => (
            <Pressable
              key={product.ean}
              onPress={() =>
                addProduct({
                  name: product.name,
                  price: product.price,
                  articleNumber: product.articleNumber,
                  ean: product.ean,
                  quantity: product.quantity > 1 ? product.quantity : undefined,
                })
              }
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            >
              <Text style={styles.chipText}>
                {`${product.quantity > 1 ? `${product.quantity} st ` : ''}${product.name} · ${product.price} kr`}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        ) : null}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={17} color={colors.textFaint} />
          <TextInput
            style={styles.search}
            placeholder={
              groups.length > 0 ? `Sök i ${part!.name}…` : 'Sök namn, artikelnummer eller EAN…'
            }
            placeholderTextColor={colors.textFaint}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
            autoFocus
          />
        </View>
        <Pressable
          onPress={() => setInStockOnly((value) => !value)}
          style={styles.checkRow}
          hitSlop={6}
        >
          <Ionicons
            name={inStockOnly ? 'checkbox' : 'square-outline'}
            size={20}
            color={inStockOnly ? colors.accentLight : colors.textFaint}
          />
          <Text style={styles.checkLabel}>Bara i lager</Text>
          {searching ? <ActivityIndicator size="small" color={colors.accentLight} /> : null}
        </Pressable>
        {part ? (
          <View style={styles.groupRow}>
            {[false, true].map((all) => (
              <Pressable
                key={String(all)}
                onPress={() => setAllGroups(all)}
                style={[styles.chip, allGroups === all && styles.chipActive]}
              >
                <Text style={styles.chipText}>{all ? 'Alla grupper' : part.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.form}>
          <TextInput
            style={[styles.input, styles.inputName]}
            placeholder="Namn"
            placeholderTextColor={colors.textFaint}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={[styles.input, styles.inputPrice]}
            placeholder="kr"
            placeholderTextColor={colors.textFaint}
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
          />
        </View>
        {showAddButton ? (
          <FitPressable
            onPress={add}
            disabled={!manualName}
            style={[styles.addButton, !manualName && styles.addButtonDisabled]}
          >
            <Text style={styles.addButtonText}>Lägg till</Text>
          </FitPressable>
        ) : null}
        <FlatList style={webScroll}
          // FlatList can't change its number of columns, so a new number makes a new list.
          key={columns}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? styles.cardRow : undefined}
          onLayout={(event) => setListWidth(event.nativeEvent.layout.width)}
          data={results}
          keyExtractor={(item, index) => `${item.articleNumber}-${item.ean}-${index}`}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.listContent, webScrollContent]}
          renderItem={({ item, index }) => (
            <>
              <View style={columns > 1 && styles.cardCell}>
                <ProductResultCard product={item} onPick={() => addProduct(item)} />
              </View>
              {/* An empty cell keeps a lone last card the same width. */}
              {columns > 1 && index === results.length - 1 && index % columns === 0 ? (
                <View style={styles.cardCell} />
              ) : null}
            </>
          )}
          ListEmptyComponent={
            searched ? (
              <Text style={styles.empty}>
                {inStockOnly ? 'Inget i lager matchar.' : 'Ingen produkt matchar.'}
              </Text>
            ) : null
          }
          ListFooterComponent={
            groups.length > 0 && searched ? (
              <FitPressable onPress={() => setAllGroups(true)} style={styles.allGroups}>
                <Text style={styles.allGroupsText}>Sök i alla grupper</Text>
              </FitPressable>
            ) : null
          }
        />
      </View>
    </Modal>
  );
}
