import React from 'react';
import { View } from 'react-native';
import { spacing, createStyles } from '../theme';

// Responsive card grid: two columns on phones, three on wide screens.
export const CardGrid = ({ items, renderItem, keyOf = (item) => item.id, columns = 2, style }) => {
  const rows = [];
  for (let i = 0; i < items.length; i += columns) {
    rows.push(items.slice(i, i + columns));
  }
  return (
    <View style={[styles.grid, style]}>
      {rows.map((row) => (
        <View key={keyOf(row[0])} style={styles.row}>
          {row.map((item) => (
            <View key={keyOf(item)} style={styles.cell}>
              {renderItem(item)}
            </View>
          ))}
          {Array.from({ length: columns - row.length }).map((_, index) => (
            <View key={`spacer-${index}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = createStyles(() => ({
  grid: { paddingHorizontal: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  cell: { flex: 1 },
}));
