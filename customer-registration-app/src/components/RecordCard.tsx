import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { toDisplayDate, Customer } from "../api/customers";
import { COLORS } from "../constants/colors";
import { RECORDS_STRINGS } from "../constants/strings";

type Props = {
  customer: Customer;
  onPress: () => void;
};

/** One row in the records list. */
export default function RecordCard({ customer, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Open record of ${customer.full_name}`}
    >
      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>
          {customer.full_name}
        </Text>
        <Text style={styles.line}>
          {customer.age} yrs • {customer.gender} • {customer.mobile_no}
        </Text>
        <Text style={styles.meta}>
          {RECORDS_STRINGS.srNoPrefix} {customer.sr_no} •{" "}
          {RECORDS_STRINGS.campPrefix} {toDisplayDate(customer.camp_date)}
        </Text>
      </View>
      <Text style={styles.arrow}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  pressed: { opacity: 0.7 },
  content: { flex: 1 },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  line: { fontSize: 14, color: COLORS.text, marginTop: 4 },
  meta: { fontSize: 12, color: COLORS.secondaryText, marginTop: 4 },
  arrow: { fontSize: 25, color: COLORS.secondaryText, marginLeft: 8 },
});
