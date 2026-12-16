import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { standardProductsFor } from '../lib/prices';
import { colors } from '../lib/theme';
import { Product, Task, uid } from '../lib/types';
import { AddProductModal } from './AddProductModal';
import { FitPressable } from './FitPressable';
import { styles } from './ProductChoices.styles';
import { ProductMeta } from './ProductMeta';

/** What picking or editing the alternatives changes on the task. */
export type ProductChoicePatch = Pick<Task, 'products' | 'productChoices'>;

/**
 * One cell per part where the AI found several products that may fit. Tapping
 * it opens the alternatives: pick one (it becomes the task's product), remove
 * some or add another.
 */
export function ProductChoices({
  task,
  onChange,
}: {
  task: Task;
  onChange: (patch: ProductChoicePatch) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const choices = task.productChoices ?? [];
  const open = choices.find((choice) => choice.id === openId);

  const close = () => {
    setAdding(false);
    setOpenId(null);
  };

  const pick = (product: Product) => {
    close();
    onChange({
      products: [...task.products, product],
      productChoices: choices.filter((choice) => choice.id !== openId),
    });
  };

  /** Removing the last alternative removes the cell. */
  const setOptions = (options: Product[]) => {
    if (options.length === 0) close();
    onChange({
      products: task.products,
      productChoices: choices
        .map((choice) => (choice.id === openId ? { ...choice, options } : choice))
        .filter((choice) => choice.options.length > 0),
    });
  };

  return (
    <>
      {choices.map((choice) => (
        <Pressable
          key={choice.id}
          onPress={() => setOpenId(choice.id)}
          style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
        >
          <View style={styles.text}>
            <Text style={styles.cellPart}>{choice.part}</Text>
            <Text style={styles.cellTitle}>Flera alternativ hittades, var god välj</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.accentLight} />
        </Pressable>
      ))}
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close}>
          {/* Taps inside the card don't reach the backdrop. */}
          <Pressable style={styles.card} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.heading}>Välj {open?.part.toLowerCase()}</Text>
              <Pressable onPress={close} hitSlop={8} style={styles.close} accessibilityLabel="Stäng">
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {open?.options.map((product) => (
                <View key={product.id} style={styles.row}>
                  <Pressable
                    onPress={() => pick(product)}
                    style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                  >
                    <View style={styles.text}>
                      <Text style={styles.name}>
                        {product.quantity ? `${product.quantity} st ` : ''}
                        {product.name}
                      </Text>
                      <ProductMeta product={product} />
                    </View>
                    <Text style={styles.price}>{product.price > 0 ? `${product.price} kr` : '– kr'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setOptions(open.options.filter((p) => p.id !== product.id))}
                    hitSlop={8}
                    accessibilityLabel={`Ta bort ${product.name}`}
                  >
                    <Ionicons name="trash-outline" size={19} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
            <FitPressable onPress={() => setAdding(true)} style={styles.add}>
              <Ionicons name="add-circle-outline" size={20} color={colors.accentLight} />
              <Text style={styles.addText}>Lägg till alternativ</Text>
            </FitPressable>
          </Pressable>
        </Pressable>
        <AddProductModal
          visible={adding}
          standardProducts={standardProductsFor(task)}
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
