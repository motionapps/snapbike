import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  LayoutChangeEvent,
  Pressable,
  Text,
  View,
} from 'react-native';
import {
  BIKE_TYPE_OPTIONS,
  BRAKE_BACK_OPTIONS,
  BRAKE_FRONT_OPTIONS,
  BikeData,
  CHAINRING_COUNT_OPTIONS,
  COMMON_COLORS,
  ELECTRIC_SYSTEM_OPTIONS,
  GEAR_BACK_OPTIONS,
  GEAR_COUNT_OPTIONS,
  GEAR_FRONT_OPTIONS,
  GEAR_SYSTEM_OPTIONS,
} from '../lib/bikeAnalysis';
import { BIKE_BRANDS } from '../lib/bikeBrands';
import { bikeLabel, bikeSystemLabels } from '../lib/bikeLabels';
import { setByHand, SpokenField } from '../lib/spokenBike';
import { colors } from '../lib/theme';
import { styles } from './BikeDetails.styles';
import {
  DropdownAnchor,
  DropdownMode,
  DropdownOption,
  measureAnchor,
  OptionDropdown,
  SuggestInput,
} from './OptionDropdown';

export type BikeAnalysisState =
  | { status: 'idle' }
  | { status: 'analyzing' }
  | { status: 'error'; message: string }
  | { status: 'ready'; bike: BikeData };

type Props = {
  state: BikeAnalysisState;
  onRetry: () => void;
  /** Omitted = read-only rows. */
  onChange?: (data: BikeData) => void;
  /** Shows an edit button in the header's right corner. */
  onEdit?: () => void;
  /** Changing it to a non-zero value expands the details. */
  expandNonce?: number;
};

// Swatch colour for each COMMON_COLORS value.
const SWATCHES: Record<string, string> = {
  black: '#000000', white: '#FFFFFF', red: '#E53935', blue: '#1E63D6',
  green: '#2E9E4F', yellow: '#F5D90A', orange: '#F28C1B', purple: '#8E44AD',
  pink: '#F48FB1', brown: '#7B4A2A', gray: '#8A8F96', silver: '#C9CDD2',
  gold: '#D4AF37', navy: '#1B2A55', maroon: '#7A1F2B', teal: '#138A8A',
  lime: '#A4D233', cyan: '#2EC4E6', magenta: '#D6339C', beige: '#E8D9B5',
};

/** `hex` overrides the named colour's swatch. */
function Swatch({ value, hex }: { value: string; hex?: string }) {
  const color = hex ?? SWATCHES[value];
  if (!color) return null;
  return <View style={[styles.swatch, { backgroundColor: color }]} />;
}
const label = bikeLabel;
const yesNo = (value: boolean) => (value ? 'Ja' : 'Nej');

type Bike = BikeData['bike'];

/** One editable row: an option dropdown, a yes/no toggle, or free text with suggestions. */
type Field =
  | {
      label: string;
      kind: 'options';
      options: readonly string[];
      /** How the dropdown behaves; default list. */
      mode?: DropdownMode;
      /** A recording can fill it in; a set value is then highlighted. */
      spoken?: SpokenField;
      /** '' = not chosen yet. */
      get: (bike: Bike) => string;
      set: (bike: Bike, value: string) => Bike;
    }
  | {
      label: string;
      kind: 'boolean';
      get: (bike: Bike) => boolean;
      set: (bike: Bike, value: boolean) => Bike;
    }
  | {
      label: string;
      kind: 'text';
      /** Suggested as you type. */
      suggestions: readonly string[];
      get: (bike: Bike) => string;
      set: (bike: Bike, value: string) => Bike;
    };

// The setters cast because each option list matches its field's union type.
const FIELDS: Field[] = [
  {
    label: 'Märke',
    // Free text: not every brand is in the list.
    kind: 'text',
    suggestions: BIKE_BRANDS,
    get: (b) => b.brand,
    set: (b, v) => ({ ...b, brand: v }),
  },
  {
    label: 'Typ',
    kind: 'options',
    options: BIKE_TYPE_OPTIONS,
    mode: 'filter',
    get: (b) => b.bike_type,
    set: (b, v) => ({ ...b, bike_type: v as Bike['bike_type'] }),
  },
  {
    label: 'Färg',
    kind: 'options',
    options: COMMON_COLORS,
    mode: 'filter',
    get: (b) => b.color,
    // Picked by hand: the photo's hex no longer applies.
    set: (b, v) => ({ ...b, color: v as Bike['color'], color_hex: undefined }),
  },
  {
    label: 'Växel fram',
    kind: 'options',
    options: GEAR_FRONT_OPTIONS,
    get: (b) => b.gears.front,
    set: (b, v) => ({ ...b, gears: { ...b.gears, front: v as Bike['gears']['front'] } }),
  },
  {
    label: 'Växel bak',
    kind: 'options',
    options: GEAR_BACK_OPTIONS,
    get: (b) => b.gears.back,
    set: (b, v) => ({ ...b, gears: { ...b.gears, back: v as Bike['gears']['back'] } }),
  },
  {
    label: 'Broms fram',
    kind: 'options',
    options: BRAKE_FRONT_OPTIONS,
    get: (b) => b.brakes.front,
    set: (b, v) => ({ ...b, brakes: { ...b.brakes, front: v as Bike['brakes']['front'] } }),
  },
  {
    label: 'Broms bak',
    kind: 'options',
    options: BRAKE_BACK_OPTIONS,
    get: (b) => b.brakes.back,
    set: (b, v) => ({ ...b, brakes: { ...b.brakes, back: v as Bike['brakes']['back'] } }),
  },
  {
    label: 'Dämpning fram',
    kind: 'boolean',
    get: (b) => b.dampers.front,
    set: (b, v) => ({ ...b, dampers: { ...b.dampers, front: v } }),
  },
  {
    label: 'Dämpning bak',
    kind: 'boolean',
    get: (b) => b.dampers.back,
    set: (b, v) => ({ ...b, dampers: { ...b.dampers, back: v } }),
  },
  {
    label: 'Elcykel',
    kind: 'boolean',
    get: (b) => b.electric,
    set: (b, v) => ({ ...b, electric: v }),
  },
];

// Picked by hand or heard in a recording, never by the photo analysis; they help the AI find the right parts.
const MANUAL_FIELDS: Field[] = [
  {
    label: 'Antal klingor fram',
    kind: 'options',
    options: CHAINRING_COUNT_OPTIONS,
    spoken: 'chainring_count',
    get: (b) => String(b.chainring_count ?? ''),
    set: (b, v) => ({ ...b, chainring_count: Number(v) }),
  },
  {
    label: 'Antal växlar bak',
    kind: 'options',
    options: GEAR_COUNT_OPTIONS,
    spoken: 'gear_count',
    get: (b) => String(b.gear_count ?? ''),
    set: (b, v) => ({ ...b, gear_count: Number(v) }),
  },
  {
    label: 'Växelsystem',
    kind: 'options',
    options: GEAR_SYSTEM_OPTIONS,
    spoken: 'gear_system',
    get: (b) => b.gear_system ?? '',
    set: (b, v) => ({ ...b, gear_system: v as Bike['gear_system'] }),
  },
];
const ELECTRIC_SYSTEM_FIELD: Field = {
  label: 'Elsystem',
  kind: 'options',
  options: ELECTRIC_SYSTEM_OPTIONS,
  spoken: 'electric_system',
  get: (b) => b.electric_system ?? '',
  set: (b, v) => ({ ...b, electric_system: v as Bike['electric_system'] }),
};

/** Footer under the bike photo: "Mer information" that expands to the analysis. */
export function BikeDetails({ state, onRetry, onChange, onEdit, expandNonce }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  // Fully open: stop clipping so the brand suggestions can float past the rows.
  const [open, setOpen] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!expandNonce || state.status !== 'ready') return;
    setExpanded(true);
    Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => finished && setOpen(true));
  }, [expandNonce, state.status]);

  if (state.status === 'idle') return null;

  if (state.status === 'analyzing') {
    return (
      <View style={styles.header}>
        <ActivityIndicator size="small" color={colors.accentLight} />
        <Text style={styles.headerFaint}>Analyserar cykeln…</Text>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <Pressable onPress={onRetry} style={styles.header}>
        <Ionicons name="warning-outline" size={16} color={colors.danger} />
        <Text style={styles.errorText} numberOfLines={2}>
          Kunde inte analysera bilden. {state.message} Tryck för att försöka igen.
        </Text>
        <Ionicons name="refresh" size={16} color={colors.textSecondary} />
      </Pressable>
    );
  }

  const { bike } = state.bike;
  const systems = bikeSystemLabels({
    ...bike,
    electric_system: bike.electric ? bike.electric_system : undefined,
  });
  const update = onChange ? (next: Bike) => onChange({ ...state.bike, bike: next }) : undefined;

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    setOpen(false);
    Animated.timing(progress, {
      toValue: next ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      // Height can't run on the native driver.
      useNativeDriver: false,
    }).start(({ finished }) => finished && setOpen(next));
  };

  const onContentLayout = (event: LayoutChangeEvent) => {
    setContentHeight(event.nativeEvent.layout.height);
  };

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View style={styles.root}>
      <Pressable onPress={toggle} style={styles.header} hitSlop={4}>
        <Ionicons name="sparkles" size={15} color={colors.accentLight} />
        <View style={styles.headerTexts}>
          <Text style={styles.headerText}>Information om cykeln</Text>
          {systems.length > 0 ? (
            <Text style={styles.headerSystems}>{systems.join(' · ')}</Text>
          ) : null}
        </View>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={8} style={styles.editButton}>
            <Ionicons name="create-outline" size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
        <Animated.View style={[styles.chevron, { transform: [{ rotate }] }]}>
          <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
        </Animated.View>
      </Pressable>

      <Animated.View
        style={[
          styles.body,
          open && styles.bodyOpen,
          {
            height: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, contentHeight],
            }),
            opacity: progress,
          },
        ]}
        pointerEvents={expanded ? 'auto' : 'none'}
      >
        {/* Absolutely positioned so it lays out at its natural height. */}
        <View style={styles.content} onLayout={onContentLayout}>
          <View style={styles.divider} />
          <BikeFieldRows bike={bike} onChange={update} />
        </View>
      </Animated.View>
    </View>
  );
}

type RowsProps = {
  bike: Bike;
  /** Omitted = read-only rows. */
  onChange?: (bike: Bike) => void;
};

/** Space between the columns when the rows lay out in two. */
const COLUMN_GAP = 24;
/** Wide containers: all ten fields in two lines, label above value. */
const STACKED_COLUMNS = 5;
/** The stacked cells are narrower than their options. */
const DROPDOWN_MIN_WIDTH = 240;

type OptionsField = Extract<Field, { kind: 'options' }>;

// Built once per list: the brand list has thousands of entries.
const suggestionCache = new Map<readonly string[], DropdownOption[]>();
function suggestionOptions(values: readonly string[]): DropdownOption[] {
  let options = suggestionCache.get(values);
  if (!options) {
    options = values.map((value) => ({ value, label: value }));
    suggestionCache.set(values, options);
  }
  return options;
}
type Dropdown = { field: OptionsField; anchor: DropdownAnchor };

/** The bike's fields as rows: brand is typed inline, options open a dropdown under the row. */
export function BikeFieldRows({ bike, onChange }: RowsProps) {
  const [dropdown, setDropdown] = useState<Dropdown | null>(null);
  const [width, setWidth] = useState(0);
  const readOnly = !onChange;
  const columns = width >= 800 ? STACKED_COLUMNS : width >= 620 ? 2 : 1;
  const stacked = columns === STACKED_COLUMNS;
  const columnGap = columns === 2 ? COLUMN_GAP : 0;
  const cellWidth =
    columns > 1 ? Math.floor((width - columnGap * (columns - 1)) / columns) : undefined;
  const options = (dropdown?.field.options ?? []).map((option) => ({
    value: option,
    label: label(option),
    leading: <Swatch value={option} />,
  }));

  const renderFields = (fields: Field[]) =>
    fields.map((field, index) => (
      <View
        key={field.label}
        style={[
          styles.cell,
          { width: cellWidth ?? '100%' },
          // Above the cells after it, so its suggestions float over them.
          field.kind === 'text' && styles.cellOnTop,
        ]}
      >
        <FieldRow
          field={field}
          bike={bike}
          divider={index >= columns}
          stacked={stacked}
          onChange={onChange}
          onOpen={setDropdown}
          readOnly={readOnly}
        />
      </View>
    ));

  return (
    <>
      <View
        // Above the manual section too, for the same suggestions.
        style={[styles.grid, styles.cellOnTop, { columnGap }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {renderFields(FIELDS)}
      </View>
      <Text style={styles.manualHeading}>Fylls i manuellt eller från inspelningen</Text>
      <View style={[styles.grid, { columnGap }]}>
        {renderFields(bike.electric ? [...MANUAL_FIELDS, ELECTRIC_SYSTEM_FIELD] : MANUAL_FIELDS)}
      </View>
      <OptionDropdown
        anchor={dropdown?.anchor ?? null}
        options={options}
        mode={dropdown?.field.mode}
        value={dropdown ? dropdown.field.get(bike) : ''}
        onPick={(value) => {
          if (dropdown && onChange) {
            const { field } = dropdown;
            onChange(field.set(field.spoken ? setByHand(bike, field.spoken) : bike, value));
          }
          setDropdown(null);
        }}
        onClose={() => setDropdown(null)}
      />
    </>
  );
}

type FieldRowProps = {
  field: Field;
  bike: Bike;
  divider: boolean;
  /** Label above the value instead of beside it. */
  stacked: boolean;
  readOnly: boolean;
  onChange?: (bike: Bike) => void;
  onOpen: (dropdown: Dropdown) => void;
};

function FieldRow({ field, bike, divider, stacked, readOnly, onChange, onOpen }: FieldRowProps) {
  const ref = useRef<View>(null);
  const rowStyle = [styles.row, stacked && styles.rowStacked, divider && styles.rowDivider];
  const labelStyle = [styles.rowLabel, stacked && styles.rowLabelStacked];
  const valueStyle = [styles.rowValue, stacked && styles.rowValueStacked];
  const textStyle = [styles.rowText, stacked && styles.rowTextStacked];
  const valueWrapStyle = [styles.rowValueWrap, stacked && styles.rowValueWrapStacked];

  if (field.kind === 'text') {
    return (
      <View style={rowStyle}>
        <View style={textStyle}>
          <Text style={labelStyle}>{field.label}</Text>
          <View style={valueWrapStyle}>
            {readOnly ? (
              <Text style={valueStyle}>{field.get(bike) || '–'}</Text>
            ) : (
              <SuggestInput
                style={[valueStyle, styles.rowInput]}
                listStyle={stacked && styles.suggestListStacked}
                value={field.get(bike)}
                onChangeText={(text) => onChange?.(field.set(bike, text))}
                options={suggestionOptions(field.suggestions)}
                placeholder="Skriv märke"
              />
            )}
          </View>
        </View>
      </View>
    );
  }

  const onPress = () => {
    if (!onChange) return;
    if (field.kind === 'boolean') {
      onChange(field.set(bike, !field.get(bike)));
      return;
    }
    measureAnchor(ref, (anchor) =>
      onOpen({ field, anchor: { ...anchor, width: Math.max(anchor.width, DROPDOWN_MIN_WIDTH) } })
    );
  };

  const value =
    field.kind === 'boolean'
      ? yesNo(field.get(bike))
      : label(field.get(bike)) || (readOnly ? '–' : 'Välj');

  // Gears and electric system decide which parts are suggested, so a set value stands out.
  const spokenField = field.kind === 'options' && field.get(bike) ? field.spoken : undefined;
  const fromRecording = !!spokenField && bike.from_recording?.[spokenField] !== undefined;

  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      disabled={readOnly}
      style={({ pressed }) => [
        ...rowStyle,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={textStyle}>
        <Text style={labelStyle}>{field.label}</Text>
        <View style={valueWrapStyle}>
          {field.kind === 'options' ? (
            <Swatch
              value={field.get(bike)}
              hex={field.options === COMMON_COLORS ? bike.color_hex : undefined}
            />
          ) : null}
          {spokenField ? <Ionicons name="checkmark-circle" size={16} color={colors.ok} /> : null}
          <View style={styles.valueTexts}>
            <Text style={[valueStyle, styles.valueText, spokenField && styles.valueSet]}>{value}</Text>
            {fromRecording ? <Text style={styles.fromRecording}>Från inspelningen</Text> : null}
          </View>
        </View>
      </View>
      {readOnly ? null : (
        <Ionicons
          name={field.kind === 'boolean' ? 'swap-horizontal' : 'chevron-down'}
          size={stacked ? 16 : 18}
          color={colors.textFaint}
        />
      )}
    </Pressable>
  );
}

