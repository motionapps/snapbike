import { ReactNode } from 'react';
import { Text, View } from 'react-native';
import {
  Job,
  Product,
  jobTotal,
  openChoices,
  productTotal,
  standardPrice,
  taskProductsTotal,
} from '../lib/types';
import { styles } from './JobOverview.styles';
import { ProductLine } from './ProductDetail';

const kr = (n: number) => `${n.toLocaleString('sv-SE')} kr`;

/** A job's work, products, comments and total. readOnly: the products can't be opened. */
export function JobOverview({ job, readOnly = false }: { job: Job; readOnly?: boolean }) {
  // Rough overview of everything to do; denied Jobblista tasks are left out.
  const overviewTasks = [
    ...job.tasks,
    ...job.inspectionTasks.filter((task) => task.approval !== 'nekad'),
  ];
  const laborTotal = overviewTasks.reduce((sum, task) => sum + task.price, 0);
  const productsTotal = overviewTasks.reduce(
    (sum, task) => sum + taskProductsTotal(task),
    0
  );

  const ProductName = readOnly ? PlainProduct : ProductLine;

  return (
    <View style={styles.overview}>
      {overviewTasks.length === 0 ? (
        <Text style={styles.overviewEmpty}>Inga jobb än</Text>
      ) : (
        overviewTasks.map((task) => (
          <View key={task.id} style={styles.overviewRow}>
            <Text style={styles.overviewTitle}>{task.title}</Text>
            <View style={styles.overviewLineRow}>
              <Text style={styles.overviewLine}>Arbete</Text>
              <Text style={styles.overviewLine}>{kr(task.price)}</Text>
            </View>
            {task.products.map((product) => (
              <View key={product.id} style={styles.overviewLineRow}>
                <ProductName product={product}>
                  <Text style={[styles.overviewLine, styles.overviewProductName]}>
                    {(product.quantity ?? 1) > 1
                      ? `${product.quantity} × ${product.name} (${kr(product.price)}/st)`
                      : product.name}
                  </Text>
                </ProductName>
                <Text style={styles.overviewLine}>{kr(productTotal(product))}</Text>
              </View>
            ))}
            {openChoices(task).map((choice) => (
              <View key={choice.id} style={styles.overviewLineRow}>
                <Text style={styles.overviewLine}>{choice.part} (ej vald)</Text>
                <Text style={styles.overviewLine}>från {kr(standardPrice(choice))}</Text>
              </View>
            ))}
            {task.note?.trim() ? (
              <Text style={styles.overviewNote}>{task.note.trim()}</Text>
            ) : null}
          </View>
        ))
      )}
      {[
        { label: 'Verkstadskommentar', text: job.mechanicComment },
        { label: 'Kundkommentar', text: job.customerComment },
      ]
        .filter((comment) => comment.text.trim() !== '')
        .map((comment) => (
          <View key={comment.label} style={styles.overviewRow}>
            <Text style={styles.overviewTitle}>{comment.label}</Text>
            <Text style={styles.overviewNote}>{comment.text.trim()}</Text>
          </View>
        ))}
      <View style={styles.overviewLineRow}>
        <Text style={styles.overviewLine}>Arbete</Text>
        <Text style={styles.overviewLine}>{kr(laborTotal)}</Text>
      </View>
      <View style={styles.overviewLineRow}>
        <Text style={styles.overviewLine}>Produkter</Text>
        <Text style={styles.overviewLine}>{kr(productsTotal)}</Text>
      </View>
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Totalt</Text>
        <Text style={styles.totalValue}>
          {kr(jobTotal(job.tasks, job.inspectionTasks))}
        </Text>
      </View>
    </View>
  );
}

function PlainProduct({ children }: { product: Product; children: ReactNode }) {
  return <View style={styles.plainProduct}>{children}</View>;
}
