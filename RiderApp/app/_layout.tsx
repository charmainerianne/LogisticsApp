import { Stack } from 'expo-router';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';

// Prevent the splash screen from auto-hiding before asset loading is complete
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    // Hide the splash screen once the navigation tree mounts
    SplashScreen.hideAsync();
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Default entrance route */}
      <Stack.Screen name="login" />
      {/* Main driver core feature tab systems */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }}/>
    </Stack>
  );
}