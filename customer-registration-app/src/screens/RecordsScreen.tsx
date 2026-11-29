import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ApiError, Customer, listCustomers } from "../api/customers";
import RecordCard from "../components/RecordCard";
import { COLORS } from "../constants/colors";
import { RECORDS_STRINGS as T } from "../constants/strings";

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 400;

type Props = {
  onBack: () => void;
  onOpenRecord: (id: string) => void;
};

export default function RecordsScreen({ onBack, onOpenRecord }: Props) {
  const [search, setSearch] = useState("");
  // The search text only "settles" after the user pauses typing, so we
  // don't call the server on every key press.
  const [settledSearch, setSettledSearch] = useState("");

  const [items, setItems] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true); // first page
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Each request gets a number. If a newer request starts before an older
  // one finishes, the older answer is ignored (e.g. fast typing).
  const latestRequest = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSettledSearch(search), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  /** Loads page one (replacing the list). */
  const loadFirstPage = useCallback(
    async (mode: "initial" | "refresh") => {
      const requestId = ++latestRequest.current;
      if (mode === "initial") setLoading(true);
      if (mode === "refresh") setRefreshing(true);
      setError(null);

      try {
        const page = await listCustomers({
          q: settledSearch,
          limit: PAGE_SIZE,
          offset: 0,
        });
        if (requestId !== latestRequest.current) return;
        setItems(page.items);
        setTotal(page.total);
      } catch (e) {
        if (requestId !== latestRequest.current) return;
        setError(e instanceof ApiError ? e.message : "Something went wrong.");
      } finally {
        if (requestId === latestRequest.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [settledSearch]
  );

  // Runs when the screen is first shown, when we come back to it (e.g. after
  // deleting a record) and whenever the settled search text changes.
  useFocusEffect(
    useCallback(() => {
      loadFirstPage("initial");
    }, [loadFirstPage])
  );

  /** Appends the next page when the user scrolls to the bottom. */
  async function loadMore() {
    if (loading || loadingMore || refreshing || error) return;
    if (items.length >= total) return;

    const requestId = latestRequest.current;
    setLoadingMore(true);
    try {
      const page = await listCustomers({
        q: settledSearch,
        limit: PAGE_SIZE,
        offset: items.length,
      });
      if (requestId !== latestRequest.current) return;
      setItems((current) => [...current, ...page.items]);
      setTotal(page.total);
    } catch (e) {
      if (requestId !== latestRequest.current) return;
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setLoadingMore(false);
    }
  }

  const isSearching = settledSearch.trim().length > 0;

  function renderBody() {
    if (loading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.centerText}>{T.loading}</Text>
        </View>
      );
    }

    if (error && items.length === 0) {
      return (
        <View style={styles.center}>
          <Text style={styles.centerTitle}>{T.loadFailedTitle}</Text>
          <Text style={styles.centerText}>{error}</Text>
          <Pressable
            onPress={() => loadFirstPage("initial")}
            style={styles.retryButton}
            accessibilityRole="button"
          >
            <Text style={styles.retryText}>{T.retryButton}</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <RecordCard customer={item} onPress={() => onOpenRecord(item.id)} />
        )}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshing={refreshing}
        onRefresh={() => loadFirstPage("refresh")}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.centerTitle}>
              {isSearching ? T.noMatchTitle : T.emptyTitle}
            </Text>
            <Text style={styles.centerText}>
              {isSearching ? T.noMatchText : T.emptyText}
            </Text>
          </View>
        }
        ListFooterComponent={
          <View>
            {loadingMore && (
              <Text style={styles.footerText}>{T.loadingMore}</Text>
            )}
            {error && items.length > 0 && (
              <Text style={styles.footerError}>{error}</Text>
            )}
          </View>
        }
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
          <Text style={styles.backText}>{T.backButton}</Text>
        </Pressable>
        <Text style={styles.title}>{T.title}</Text>
        {!loading && !error && (
          <Text style={styles.count}>
            {total} {total === 1 ? "record" : "records"}
          </Text>
        )}
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={T.searchPlaceholder}
          placeholderTextColor={COLORS.placeholder}
          accessibilityLabel={T.searchLabel}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
        />
      </View>

      {renderBody()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 12 },
  backText: { fontSize: 15, color: COLORS.primary, fontWeight: "600" },
  title: { fontSize: 26, fontWeight: "700", color: COLORS.text, marginTop: 12 },
  count: { fontSize: 13, color: COLORS.secondaryText, marginTop: 2 },
  searchInput: {
    marginTop: 14,
    backgroundColor: COLORS.inputBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
  },
  list: { paddingHorizontal: 20, paddingBottom: 32, flexGrow: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  centerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
  },
  centerText: {
    fontSize: 14,
    color: COLORS.secondaryText,
    textAlign: "center",
    marginTop: 8,
  },
  retryButton: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  retryText: { color: COLORS.white, fontWeight: "700", fontSize: 15 },
  footerText: {
    textAlign: "center",
    color: COLORS.secondaryText,
    paddingVertical: 12,
  },
  footerError: {
    textAlign: "center",
    color: COLORS.error,
    paddingVertical: 12,
  },
});
