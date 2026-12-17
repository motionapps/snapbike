import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { productCardColumns } from '../lib/cardColumns';
import { standardProductsFor } from '../lib/prices';
import { recordProductUse } from '../lib/productSearch';
import { colors } from '../lib/theme';
import { BikeData } from '../lib/bikeAnalysis';
import {
  Product,
  ProductChoice,
  Task,
  customerOptions,
  needsStaffPick,
  openChoices,
  optionPriceLabel,
  sortedOptions,
  standardPrice,
  uid,
} from '../lib/types';
import { AddProductModal } from './AddProductModal';
import { FitPressable } from './FitPressable';
import { TaskCardGrid } from './TaskCardGrid';
import { styles } from './ProductChoices.styles';
import { ProductResultCard } from './ProductResultCard';

/** What picking or editing the alternatives changes on the task. */
export type ProductChoicePatch = Pick<Task, 'products' | 'productChoices'>;

const cellTitle = (choice: ProductChoice) =>
  needsStaffPick(choice)
    ? 'Flera alternativ hittades, var god välj'
    : `Kunden väljer · ${customerOptions(choice).length} alternativ från ${standardPrice(choice).toLocaleString('sv-SE')} kr`;

/**
 * One cell per part where the AI found several products that may fit and none
 * is picked. Tapping it opens the alternatives, cheapest first: pick one (it
 * becomes the task's product), remove some or add another. Left as it is, the
 * customer picks.
 */
export function ProductChoices({
  task,
  bike,
  onChange,
}: {
  task: Task;
  bike: BikeData['bike'] | null;
  /** Without it the cells only inform. */
  onChange?: (patch: ProductChoicePatch) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const columns = productCardColumns(useWindowDimensions().width);
  const choices = task.productChoices ?? [];
  const open = openChoices(task).find((choice) => choice.id === openId);

  const close = () => {
    setAdding(false);
    setOpenId(null);
  };

  const pick = (product: Product) => {
    close();
    recordProductUse(product);
    onChange?.({
      products: [...task.products, product],
      productChoices: choices.filter((choice) => choice.id !== openId),
    });
  };

  /** Removing the last alternative removes the cell. */
  const setOptions = (options: Product[]) => {
    if (options.length === 0) close();
    onChange?.({
      products: task.products,
      productChoices: choices
        .map((choice) => (choice.id === openId ? { ...choice, options } : choice))
        .filter((choice) => choice.options.length > 0),
    });
  };

  return (
    <>
      {openChoices(task).map((choice) => (
        <Pressable
          key={choice.id}
          onPress={() => setOpenId(choice.id)}
          disabled={!onChange}
          style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
        >
          <View style={styles.text}>
            <Text style={styles.cellPart}>{choice.part}</Text>
            <Text style={styles.cellTitle}>{cellTitle(choice)}</Text>
          </View>
          {onChange ? (
            <Ionicons name="chevron-forward" size={18} color={colors.accentLight} />
          ) : null}
        </Pressable>
      ))}
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close}>
          {/* Taps inside the card don't reach the backdrop. */}
          <Pressable style={[styles.card, columns > 1 && styles.cardWide]} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.heading}>Välj {open?.part.toLowerCase()}</Text>
              <Pressable onPress={close} hitSlop={8} style={styles.close} accessibilityLabel="Stäng">
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              <TaskCardGrid gap={10} columns={columns}>
                {open && sortedOptions(open).map((product) => (
                  <ProductResultCard
                    key={product.id}
                    product={product}
                    priceLabel={optionPriceLabel(open, product)}
                    onPick={() => pick(product)}
                    onRemove={() => setOptions(open.options.filter((p) => p.id !== product.id))}
                  />
                ))}
              </TaskCardGrid>
            </ScrollView>
            <FitPressable onPress={() => setAdding(true)} style={styles.add}>
              <Ionicons name="add-circle-outline" size={20} color={colors.accentLight} />
              <Text style={styles.addText}>Lägg till alternativ</Text>
            </FitPressable>
          </Pressable>
        </Pressable>
        <AddProductModal
          visible={adding}
          partId={open?.partId ?? task.partId}
          standardProducts={standardProductsFor(task, bike)}
          onClose={() => setAdding(false)}
          onAdd={(product) => {
            setAdding(false);
            if (open) setOptions([...open.options, { ...product, id: uid() }]);
          }}
        />
      </Modal>
    </>
  );
}
