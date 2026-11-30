import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { checkSession, logout, subscribeToAuthChanges } from "../api/auth";
import { setUnauthorizedHandler } from "../api/http";
import { getSessionToken, getStoredEmployeeId } from "../api/authStorage";
import { COLORS } from "../constants/colors";
import HomeScreen from "../screens/HomeScreen";
import LoginScreen from "../screens/LoginScreen";

export default function HomeRoute() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [employeeId, setEmployeeId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const token = await getSessionToken();
        const storedEmpId = await getStoredEmployeeId();
        if (token && isMounted) {
          setIsAuthenticated(true);
          setEmployeeId(storedEmpId);
          // Confirm with the server in the background. We stay logged in
          // unless the server clearly rejects the login: with no signal the
          // app must keep working offline.
          checkSession().then((check) => {
            if (!isMounted) return;
            if (check.state === "valid") {
              setEmployeeId(check.employeeId);
            } else if (check.state === "expired") {
              setIsAuthenticated(false);
              setEmployeeId(null);
            }
          });
        }
      } catch {
        // Not authenticated
      } finally {
        if (isMounted) {
          setCheckingAuth(false);
        }
      }
    }

    checkAuth();

    const unsubscribe = subscribeToAuthChanges((authStatus) => {
      if (isMounted) {
        setIsAuthenticated(authStatus);
        if (!authStatus) {
          setEmployeeId(null);
        }
      }
    });

    // Any API call that gets a 401 (expired session) ends up here: clear the
    // login state, return to the login screen and drop deeper screens.
    setUnauthorizedHandler(() => {
      if (isMounted) {
        setIsAuthenticated(false);
        setEmployeeId(null);
      }
      if (router.canGoBack()) {
        router.dismissAll();
      }
    });

    return () => {
      isMounted = false;
      setUnauthorizedHandler(null);
      unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    setIsAuthenticated(false);
    setEmployeeId(null);
  };

  if (checkingAuth) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLoginSuccess={(empId) => {
          setIsAuthenticated(true);
          setEmployeeId(empId);
        }}
      />
    );
  }

  return (
    <HomeScreen
      employeeId={employeeId}
      onNewCustomer={() => router.push("/customer-form")}
      onRecords={() => router.push("/records")}
      onLogout={handleLogout}
    />
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
  },
});
