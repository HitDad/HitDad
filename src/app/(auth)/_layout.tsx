import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

export const unstable_settings = {
  initialRouteName: 'login',
};

export default function AuthLayout() {
  const reduceMotion = useReducedMotion();

  return (
    <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? 'fade' : 'default' }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="verify-otp" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
    </Stack>
  );
}
