import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { login } from "../api/auth";
import { ApiError } from "../api/customers";
import { COLORS } from "../constants/colors";
import { BORDER_RADIUS, FONT_SIZE, SPACING } from "../constants/theme";

interface LoginScreenProps {
  onLoginSuccess: (employeeId: string) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async () => {
    const trimmedId = employeeId.trim();
    if (!trimmedId || !password) {
      setErrorMessage("Please enter both Employee ID and password.");
      return;
    }

    setErrorMessage(null);
    setLoading(true);

    try {
      const result = await login(trimmedId, password);
      onLoginSuccess(result.employee_id);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("An unexpected error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            {/* Header / Brand */}
            <View style={styles.headerContainer}>
              <Text style={styles.brandTitle}>LOKKALYAN DIAGNOSTICS</Text>
              <Text style={styles.projectSubtitle}>Project SUSHRUTA</Text>
              <Text style={styles.title}>Employee Sign In</Text>
              <Text style={styles.subtitle}>
                Enter your employee credentials to access customer registration.
              </Text>
            </View>

            {/* Error banner */}
            {errorMessage && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {/* Employee ID field */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Employee ID</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. EMP101"
                placeholderTextColor={COLORS.placeholder}
                value={employeeId}
                onChangeText={(text) => {
                  setEmployeeId(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!loading}
              />
            </View>

            {/* Password field */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor={COLORS.placeholder}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                secureTextEntry
                autoCapitalize="none"
                editable={!loading}
              />
            </View>

            {/* Submit button */}
            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Sign In"
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>


          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: SPACING.section,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.large,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  headerContainer: {
    marginBottom: SPACING.large,
    alignItems: "center",
  },
  brandTitle: {
    fontSize: FONT_SIZE.caption,
    fontWeight: "700",
    color: COLORS.brandMaroon,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  projectSubtitle: {
    fontSize: FONT_SIZE.tiny,
    color: COLORS.secondaryText,
    marginBottom: SPACING.md,
  },
  title: {
    fontSize: FONT_SIZE.headingLg,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  subtitle: {
    fontSize: FONT_SIZE.body,
    color: COLORS.secondaryText,
    textAlign: "center",
    lineHeight: 20,
  },
  errorBox: {
    backgroundColor: COLORS.errorBackground,
    borderColor: COLORS.errorBorder,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.base,
    marginBottom: SPACING.large,
  },
  errorText: {
    color: COLORS.error,
    fontSize: FONT_SIZE.body,
    textAlign: "center",
    fontWeight: "500",
  },
  inputGroup: {
    marginBottom: SPACING.large,
  },
  label: {
    fontSize: FONT_SIZE.body,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  input: {
    height: 48,
    backgroundColor: COLORS.inputBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.base,
    fontSize: FONT_SIZE.input,
    color: COLORS.text,
  },
  button: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: "center",
    alignItems: "center",
    marginTop: SPACING.xs,
    marginBottom: SPACING.large,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: FONT_SIZE.subtitle,
    fontWeight: "600",
  },
  hintContainer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: SPACING.base,
    alignItems: "center",
  },
  hintTitle: {
    fontSize: FONT_SIZE.tiny,
    fontWeight: "600",
    color: COLORS.secondaryText,
    marginBottom: 2,
  },
  hintText: {
    fontSize: FONT_SIZE.caption,
    color: COLORS.primaryDark,
    fontWeight: "500",
  },
});
