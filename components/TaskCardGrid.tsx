import { Children, ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { taskCardColumns } from '../lib/cardColumns';

type Props = {
  children: ReactNode;
  /** Space between cards, both ways. */
  gap: number;
  /** Cards per row; the task cards' own number when left out. */
  columns?: number;
};

/** Lays cards out in rows; task cards get more than one per row only on big screens. */
export function TaskCardGrid({ children, gap, columns: givenColumns }: Props) {
  const taskColumns = taskCardColumns(useWindowDimensions().width);
  const columns = givenColumns ?? taskColumns;
  const items = Children.toArray(children);
  if (columns === 1) return <>{items}</>;

  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', alignItems: 'flex-start', gap }}>
          {row.map((item, c) => (
            <View key={c} style={{ flex: 1, minWidth: 0 }}>
              {item}
            </View>
          ))}
          {/* Empty cells keep a short last row's cards the same width. */}
          {Array.from({ length: columns - row.length }, (_, c) => (
            <View key={`empty-${c}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
