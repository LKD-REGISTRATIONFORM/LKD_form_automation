import { Stack } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

import { getDatabase } from "../db/database";

export default function RootLayout() {
  // Open the local database and create/upgrade its tables as soon as the app
  // starts. Screens will await getDatabase() themselves when they need it, so
  // a failure here is logged but must not stop the app from opening.
  // (The web build has no local database.)
  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }
    getDatabase().catch((error) =>
      console.error("Could not set up the local database:", error)
    );
  }, []);

  return <Stack screenOptions={{ headerShown: false }} />;
}
