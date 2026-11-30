import { useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  ApiError,
  Customer,
  deleteCustomer,
  getCustomer,
  toDisplayDate,
} from "../api/customers";
import { COLORS } from "../constants/colors";
import { RECORDS_STRINGS as T } from "../constants/strings";
import {
  ExportError,
  exportCustomerExcel,
  exportCustomerPdf,
} from "../export/exportFiles";
import { maskAadhaar } from "../utils/format";

type Props = {
  customerId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
};

/** One "Label ........ value" line. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function RecordDetailScreen({ customerId, onBack, onEdit }: Props) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [confirmVisible, setConfirmVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Which export is running ("pdf" / "excel"), and why the last one failed.
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setCustomer(await getCustomer(customerId));
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  // Reload whenever the screen comes back into view, so changes made on the
  // edit screen show up straight away.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCustomer(customerId);
      setConfirmVisible(false);
      onBack(); // the list reloads itself when it comes back into view
    } catch (e) {
      setConfirmVisible(false);
      setDeleteError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setDeleting(false);
    }
  }

  /** Runs one export, ignoring taps while another is in progress. */
  async function handleExport(kind: "pdf" | "excel", customer: Customer) {
    if (exporting) return;
    setExporting(kind);
    setExportError(null);
    try {
      if (kind === "pdf") {
        await exportCustomerPdf(customer);
      } else {
        await exportCustomerExcel(customer);
      }
    } catch (e) {
      setExportError(
        e instanceof ExportError ? e.message : "Something went wrong. Please try again."
      );
    } finally {
      setExporting(null);
    }
  }

  function renderBody() {
    if (loading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      );
    }

    if (loadError || !customer) {
      return (
        <View style={styles.center}>
          <Text style={styles.centerTitle}>{T.loadFailedTitle}</Text>
          <Text style={styles.centerText}>{loadError}</Text>
          <Pressable onPress={load} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{T.retryButton}</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.name}>{customer.full_name}</Text>

        <Section title={T.sectionCamp}>
          <Row label="Camp date" value={toDisplayDate(customer.camp_date)} />
          <Row label="Sr. No." value={customer.sr_no} />
          <Row label="Institution" value={customer.institution} />
        </Section>

        <Section title={T.sectionPersonal}>
          <Row label="Date of birth" value={toDisplayDate(customer.date_of_birth)} />
          <Row label="Age" value={`${customer.age} yrs`} />
          <Row label="Gender" value={customer.gender} />
          <Row label="Caste" value={customer.caste} />
          <Row label="Category" value={customer.category} />
          <Row label="Religion" value={customer.religion} />
          <Row label="Occupation" value={customer.standard_occupation} />
        </Section>

        <Section title={T.sectionContact}>
          <Row label="Mobile" value={customer.mobile_no} />
          <Row label="City / Town" value={customer.city_town} />
          <Row label="District" value={customer.district} />
          <Row label="Pincode" value={customer.pincode} />
        </Section>

        <Section title={T.sectionId}>
          <Row label="Aadhaar" value={maskAadhaar(customer.aadhaar_number)} />
        </Section>

        {deleteError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>{T.deleteFailedTitle}</Text>
            <Text style={styles.errorText}>{deleteError}</Text>
          </View>
        )}

        {exportError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>{T.exportFailedTitle}</Text>
            <Text style={styles.errorText}>{exportError}</Text>
          </View>
        )}

        <View style={styles.exportRow}>
          <Pressable
            onPress={() => handleExport("pdf", customer)}
            disabled={exporting !== null}
            style={[styles.exportButton, exporting !== null && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={T.pdfButton}
          >
            <Text style={styles.exportButtonText}>
              {exporting === "pdf" ? T.preparing : `📄 ${T.pdfButton}`}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleExport("excel", customer)}
            disabled={exporting !== null}
            style={[styles.exportButton, exporting !== null && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={T.excelButton}
          >
            <Text style={styles.exportButtonText}>
              {exporting === "excel" ? T.preparing : `📊 ${T.excelButton}`}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => onEdit(customerId)}
          style={styles.editButton}
          accessibilityRole="button"
        >
          <Text style={styles.editButtonText}>{T.editButton}</Text>
        </Pressable>

        <Pressable
          onPress={() => setConfirmVisible(true)}
          style={styles.deleteButton}
          accessibilityRole="button"
        >
          <Text style={styles.deleteButtonText}>{T.deleteButton}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
          <Text style={styles.backText}>{T.backToRecords}</Text>
        </Pressable>
        <Text style={styles.title}>{T.detailTitle}</Text>
      </View>

      {renderBody()}

      {/* Confirmation is a Modal (not Alert) so it also works on web. */}
      <Modal
        visible={confirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setConfirmVisible(false);
        }}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>{T.deleteTitle}</Text>
            <Text style={styles.dialogText}>{T.deleteMessage}</Text>

            <Pressable
              onPress={handleDelete}
              disabled={deleting}
              style={[styles.deleteButton, deleting && styles.disabled]}
              accessibilityRole="button"
            >
              <Text style={styles.deleteButtonText}>
                {deleting ? T.deleting : T.deleteConfirm}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setConfirmVisible(false)}
              disabled={deleting}
              style={styles.cancelButton}
              accessibilityRole="button"
            >
              <Text style={styles.cancelButtonText}>{T.deleteCancel}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 8 },
  backText: { fontSize: 15, color: COLORS.primary, fontWeight: "600" },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.text, marginTop: 12 },
  content: { padding: 20, paddingBottom: 40 },
  name: { fontSize: 24, fontWeight: "700", color: COLORS.text, marginBottom: 16 },
  section: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  rowLabel: { fontSize: 14, color: COLORS.secondaryText, flex: 2 },
  rowValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: "600",
    flex: 3,
    textAlign: "right",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  centerTitle: { fontSize: 17, fontWeight: "700", color: COLORS.text },
  centerText: {
    fontSize: 14,
    color: COLORS.secondaryText,
    textAlign: "center",
    marginTop: 8,
  },
  primaryButton: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  primaryButtonText: { color: COLORS.white, fontWeight: "700", fontSize: 15 },
  errorBox: {
    backgroundColor: COLORS.errorBackground,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  errorTitle: { color: COLORS.error, fontWeight: "700" },
  errorText: { color: COLORS.error, marginTop: 4 },
  exportRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  exportButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  exportButtonText: { color: COLORS.primary, fontWeight: "700", fontSize: 14 },
  editButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
    marginBottom: 6,
  },
  editButtonText: { color: COLORS.white, fontWeight: "700", fontSize: 15 },
  deleteButton: {
    backgroundColor: COLORS.error,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  deleteButtonText: { color: COLORS.white, fontWeight: "700", fontSize: 15 },
  disabled: { opacity: 0.6 },
  overlay: {
    flex: 1,
    backgroundColor: COLORS.modalOverlay,
    justifyContent: "center",
    padding: 24,
  },
  dialog: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 20 },
  dialogTitle: { fontSize: 18, fontWeight: "700", color: COLORS.text },
  dialogText: {
    fontSize: 14,
    color: COLORS.secondaryText,
    marginTop: 8,
    marginBottom: 16,
    lineHeight: 20,
  },
  cancelButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelButtonText: { color: COLORS.text, fontWeight: "600", fontSize: 15 },
});
