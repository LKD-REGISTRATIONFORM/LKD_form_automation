import { router, useLocalSearchParams } from "expo-router";

import RecordDetailScreen from "../../screens/RecordDetailScreen";

export default function RecordDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecordDetailScreen
      customerId={id}
      onBack={() => router.back()}
      onEdit={(customerId) => router.push(`/records/edit/${customerId}`)}
    />;
}
