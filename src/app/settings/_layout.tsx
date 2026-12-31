import { Stack } from 'expo-router';

import { PageHeader } from '@/components/ui/page';

// Keeps the settings root under any deep link, so the back button always has somewhere to go.
export const unstable_settings = { anchor: 'index' };

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        header: ({ navigation, options }) => <PageHeader title={options.title ?? ''} onBack={navigation.goBack} />,
      }}
    />
  );
}
