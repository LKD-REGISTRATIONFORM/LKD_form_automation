import { router } from "expo-router";

import RecordsScreen from "../../screens/RecordsScreen";

export default function RecordsRoute() {
  return (
    <RecordsScreen
      onBack={() => router.back()}
      onOpenRecord={(id) => router.push(`/records/${id}`)}
    />
  );
}
