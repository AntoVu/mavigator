import { Stack } from 'expo-router';

import { PageHeader } from '@/components/ui/page';

export default function ScheduleLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // The MyMav import, which is a Settings page too.
        header: ({ navigation, options }) => <PageHeader title={options.title ?? ''} onBack={navigation.goBack} />,
      }}
    />
  );
}
