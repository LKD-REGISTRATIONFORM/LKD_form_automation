import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const TOKEN_KEY = "lkd_session_token";
export const EMPLOYEE_KEY = "lkd_employee_id";

// In-memory fallback for environments where SecureStore is unavailable (e.g. web/test)
const memoryStorage = new Map<string, string>();

async function isSecureStoreAvailable(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }
  try {
    return typeof SecureStore?.isAvailableAsync === "function"
      ? await SecureStore.isAvailableAsync()
      : false;
  } catch {
    return false;
  }
}

/** Store the session token and employee ID securely. */
export async function saveSessionToken(
  token: string,
  employeeId?: string
): Promise<void> {
  memoryStorage.set(TOKEN_KEY, token);
  if (employeeId) {
    memoryStorage.set(EMPLOYEE_KEY, employeeId);
  }

  try {
    if (await isSecureStoreAvailable()) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      if (employeeId) {
        await SecureStore.setItemAsync(EMPLOYEE_KEY, employeeId);
      }
    }
  } catch (error) {
    // Graceful fallback to memory storage
  }
}

/** Retrieve the current session token if one exists. */
export async function getSessionToken(): Promise<string | null> {
  try {
    if (await isSecureStoreAvailable()) {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token) {
        return token;
      }
    }
  } catch {
    // Fall back to memory storage
  }
  return memoryStorage.get(TOKEN_KEY) ?? null;
}

/** Retrieve the stored employee ID. */
export async function getStoredEmployeeId(): Promise<string | null> {
  try {
    if (await isSecureStoreAvailable()) {
      const empId = await SecureStore.getItemAsync(EMPLOYEE_KEY);
      if (empId) {
        return empId;
      }
    }
  } catch {
    // Fall back to memory storage
  }
  return memoryStorage.get(EMPLOYEE_KEY) ?? null;
}

/** Remove the stored session token and employee ID on logout. */
export async function clearSessionToken(): Promise<void> {
  memoryStorage.delete(TOKEN_KEY);
  memoryStorage.delete(EMPLOYEE_KEY);

  try {
    if (await isSecureStoreAvailable()) {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(EMPLOYEE_KEY);
    }
  } catch {
    // Fall back to memory storage
  }
}
