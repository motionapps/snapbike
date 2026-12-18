import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useState } from 'react';
import { KeyboardTypeOptions, Pressable, Text, TextInput, View } from 'react-native';
import { normalizeEmail, normalizePhone } from '../lib/contact';
import { searchCustomers } from '../lib/supabase';
import { colors } from '../lib/theme';
import { Customer, EMPTY_CUSTOMER, SavedCustomer } from '../lib/types';
import { Collapsible } from './Collapsible';
import { styles } from './CustomerSection.styles';
import { FitPressable } from './FitPressable';
import { DropdownOption, SuggestInput } from './OptionDropdown';

/** Fields whose text searches existing customers. */
type SearchField = 'firstName' | 'lastName' | 'phone';

/** From this width the fields lie two and two, like the bike's fields. */
const TWO_COLUMN_MIN_WIDTH = 620;

type Props = {
  /** As saved; the fields start from it. Give the section a new key to start over. */
  customer: Customer | null;
  bikeNumber: string;
  onImportBooking: () => void;
  onSave: (customer: Customer, bikeNumber: string) => void;
  /** An existing customer was picked: goes on the order at once. */
  onPickCustomer: (match: SavedCustomer) => void;
  /** Omitted = the customer has no earlier jobs. */
  onShowHistory?: () => void;
  /** Changing it to a non-zero value expands the section. */
  expandNonce?: number;
};

/**
 * Below the bike details: fetch a booking, or fill in the customer and the bike tag.
 * Every field is optional so a job can be filled in partially; the tag must be 1–100
 * when given. Saved with the button, as a half-typed phone would become its own customer;
 * picking an existing customer needs no save.
 */
export function CustomerSection({
  customer: saved,
  bikeNumber: savedBikeNumber,
  onImportBooking,
  onSave,
  onPickCustomer,
  onShowHistory,
  expandNonce,
}: Props) {
  const [customer, setCustomer] = useState<Customer>(saved ?? EMPTY_CUSTOMER);
  const [bikeNumber, setBikeNumber] = useState(savedBikeNumber);

  const [wide, setWide] = useState(false);
  const [searchField, setSearchField] = useState<SearchField | null>(null);
  const [matches, setMatches] = useState<SavedCustomer[]>([]);

  // The tag can arrive from the photo while the form is open: fill in only the tag.
  useEffect(() => {
    setBikeNumber((current) => current || savedBikeNumber);
  }, [savedBikeNumber]);

  const searchText = searchField ? customer[searchField] : '';
  useEffect(() => {
    if (searchText.trim().length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchCustomers(searchText)
        .then((found) => {
          if (!cancelled) setMatches(found);
        })
        .catch((err) => console.warn(err instanceof Error ? err.message : err));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchText]);

  const pick = (match: SavedCustomer) => {
    setCustomer(match.customer);
    setSearchField(null);
    setMatches([]);
    onPickCustomer(match);
  };

  // The option value is the match's index, so a pick fills the whole customer.
  // Searching by phone puts the number first, with the name under it.
  const matchOptions = (field: SearchField): DropdownOption[] =>
    matches.map(({ customer: match }, index) => {
      const name = [match.firstName, match.lastName].filter(Boolean).join(' ');
      const phoneFirst = field === 'phone' && !!match.phone;
      return {
        value: String(index),
        label: phoneFirst ? match.phone : name || match.phone,
        detail: phoneFirst ? name : match.phone,
        detailBelow: true,
        leading: <Ionicons name="person-outline" size={16} color={colors.textFaint} />,
      };
    });
  const searchProps = (field: SearchField) => ({
    value: customer[field],
    onChange: set(field),
    options: searchField === field ? matchOptions(field) : [],
    onPick: (value: string) => {
      const match = matches[Number(value)];
      if (match) pick(match);
    },
  });

  const bikeNum = Number(bikeNumber);
  const bikeInvalid =
    bikeNumber !== '' && (bikeNum < 1 || bikeNum > 100 || !Number.isInteger(bikeNum));
  const phone = normalizePhone(customer.phone);
  const email = normalizeEmail(customer.email);
  const missingPhone = customer.phone.trim() === '';
  const phoneInvalid = !missingPhone && !phone;
  const emailInvalid = customer.email.trim() !== '' && !email;
  const invalid = bikeInvalid || phoneInvalid || emailInvalid;
  const missingTag = bikeNumber === '';
  const set = (key: keyof Customer) => (text: string) => {
    setCustomer((current) => ({ ...current, [key]: text }));
    setSearchField(key === 'email' ? null : key);
  };

  const before = saved ?? EMPTY_CUSTOMER;
  const changed =
    bikeNumber !== savedBikeNumber ||
    customer.firstName !== before.firstName ||
    customer.lastName !== before.lastName ||
    customer.phone !== before.phone ||
    customer.email !== before.email;

  const save = () => {
    const trimmed = {
      firstName: customer.firstName.trim(),
      lastName: customer.lastName.trim(),
      phone: phone ?? '',
      email: email ?? '',
    };
    setCustomer(trimmed);
    onSave(trimmed, bikeNumber);
  };

  return (
    <View style={styles.card}>
      <Collapsible
        icon="person-outline"
        title="Kundinformation"
        detail={
          saved
            ? [[saved.firstName, saved.lastName].filter(Boolean).join(' '), saved.phone]
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
        onPressTitle={saved ? onShowHistory : undefined}
        headerRight={
          saved && onShowHistory ? (
            <Pressable
              accessibilityRole="button"
              onPress={onShowHistory}
              hitSlop={8}
              style={({ pressed }) => [styles.historyButton, pressed && styles.historyButtonPressed]}
            >
              <Text style={styles.historyText}>Visa tidigare jobb</Text>
            </Pressable>
          ) : null
        }
        initiallyOpen
        expandNonce={expandNonce}
      >
        <View
          style={styles.form}
          onLayout={(event) => setWide(event.nativeEvent.layout.width >= TWO_COLUMN_MIN_WIDTH)}
        >
          {saved ? null : (
            <View style={styles.buttons}>
              <CustomerButton icon="calendar-outline" label="Hämta bokning" onPress={onImportBooking} />
            </View>
          )}
          <View style={[styles.pair, styles.pairOnTop, wide && styles.pairWide]}>
            <SearchSlot layer={2} wide={wide}>
              <Field label="Förnamn" {...searchProps('firstName')} />
            </SearchSlot>
            <SearchSlot layer={1} wide={wide}>
              <Field label="Efternamn" {...searchProps('lastName')} />
            </SearchSlot>
          </View>
          <View style={[styles.pair, wide && styles.pairWide]}>
            <SearchSlot layer={1} wide={wide}>
              <Field
                label="Telefon"
                {...searchProps('phone')}
                placeholder="07x-xxx xx xx"
                keyboardType="phone-pad"
              />
            </SearchSlot>
            <View style={wide && styles.half}>
              <Field
                label="E-post"
                value={customer.email}
                onChange={set('email')}
                keyboardType="email-address"
              />
            </View>
          </View>
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Ionicons name="pricetag-outline" size={13} color={colors.textFaint} />
              <Text style={styles.label}>Cykeltagg</Text>
            </View>
            <TextInput
              style={[styles.input, styles.tagInput, bikeInvalid && styles.inputError]}
              value={bikeNumber}
              onChangeText={(text) => setBikeNumber(text.replace(/[^0-9]/g, '').slice(0, 3))}
              placeholder="1–100"
              placeholderTextColor={colors.textFaint}
              keyboardType="number-pad"
              maxLength={3}
            />
            {bikeInvalid ? (
              <Text style={styles.hint}>Cykeltaggen måste vara 1–100.</Text>
            ) : null}
          </View>
          {changed ? (
            <>
              <FitPressable
                onPress={save}
                disabled={invalid}
                style={[
                  styles.saveButton,
                  (missingPhone || missingTag) && styles.saveButtonWarning,
                  invalid && styles.saveButtonDisabled,
                ]}
              >
                <Text style={styles.saveText}>Spara kund</Text>
              </FitPressable>
              {missingPhone ? (
                <Text style={styles.warningText}>Inget telefonnummer har angetts</Text>
              ) : null}
              {phoneInvalid ? (
                <Text style={styles.hint}>Telefonnumret är inte giltigt.</Text>
              ) : null}
              {emailInvalid ? <Text style={styles.hint}>E-postadressen är inte giltig.</Text> : null}
              {missingTag ? (
                <Text style={styles.warningText}>Ingen cykeltagg har angetts</Text>
              ) : null}
            </>
          ) : null}
        </View>
      </Collapsible>
    </View>
  );
}

/** One way to pick a customer. */
export function CustomerButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.button}>
      <Ionicons name={icon} size={18} color={colors.accentLight} />
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

/**
 * Holds a searchable field. Each slot keeps a fixed layer, higher than the
 * fields below it, so its suggestions overlay them. The layer must not change
 * while typing: changing zIndex reorders the native views and the input loses
 * focus, which dismisses the keyboard.
 */
function SearchSlot({ layer, wide, children }: { layer: number; wide: boolean; children: ReactNode }) {
  return <View style={[styles.slot, wide && styles.half, { zIndex: layer, elevation: layer }]}>{children}</View>;
}

/** A labelled field; with options it suggests existing customers in the shared dropdown. */
function Field({
  label,
  value,
  onChange,
  options,
  onPick,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  options?: DropdownOption[];
  onPick?: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
}) {
  const autoCapitalize = keyboardType === 'email-address' ? 'none' : 'words';
  if (options) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <SuggestInput
          style={styles.input}
          containerStyle={styles.suggestField}
          listStyle={styles.suggestList}
          value={value}
          onChangeText={onChange}
          options={options}
          filter={false}
          onPick={onPick}
          placeholder={placeholder}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
      </View>
    );
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
    </View>
  );
}
