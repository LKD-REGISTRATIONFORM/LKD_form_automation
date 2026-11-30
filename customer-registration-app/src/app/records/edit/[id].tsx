import { router, useLocalSearchParams } from "expo-router";

import EditRecordScreen from "../../../screens/EditRecordScreen";

export default function EditRecordRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <EditRecordScreen
      customerId={id}
      onBack={() => router.back()}
      onSaved={() => router.back()} // back to the detail screen, which reloads
    />
  );
}
