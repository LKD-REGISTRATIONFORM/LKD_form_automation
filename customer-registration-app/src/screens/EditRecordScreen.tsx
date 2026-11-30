import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ApiError, Customer, getCustomer } from "../api/customers";
import { COLORS } from "../constants/colors";
import { RECORDS_STRINGS as T } from "../constants/strings";
import CustomerFormScreen from "./CustomerFormScreen";

type Props = {
  customerId: string;
  onBack: () => void;
  onSaved: () => void;
};

/** Loads one customer, then shows the registration form filled in for editing. */
export default function EditRecordScreen({ customerId, onBack, onSaved }: Props) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setCustomer(await getCustomer(customerId));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  if (customer) {
    return (
      <CustomerFormScreen customer={customer} onBack={onBack} onSaved={onSaved} />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {error ? (
        <View style={styles.center}>
          <Text style={styles.title}>{T.loadFailedTitle}</Text>
          <Text style={styles.text}>{error}</Text>
          <Pressable onPress={load} style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>{T.retryButton}</Text>
          </Pressable>
          <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
            <Text style={styles.back}>{T.backToRecords}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  title: { fontSize: 17, fontWeight: "700", color: COLORS.text },
  text: { fontSize: 14, color: COLORS.secondaryText, textAlign: "center", marginTop: 8 },
  button: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  buttonText: { color: COLORS.white, fontWeight: "700", fontSize: 15 },
  back: { marginTop: 18, color: COLORS.primary, fontWeight: "600", fontSize: 15 },
});
