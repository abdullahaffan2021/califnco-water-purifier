import { Redirect } from 'expo-router';
import { useAuthStore } from '../src/store/authStore';

export default function Index() {
  const { firebaseUser, profile } = useAuthStore();

  if (!firebaseUser) {
    return <Redirect href="/(auth)/login" />;
  }
  if (profile?.role === 'dealer') {
    return profile.dealerStatus === 'approved' ? (
      <Redirect href="/(dealer)/(tabs)/dashboard" />
    ) : (
      <Redirect href="/(dealer)/status" />
    );
  }
  return <Redirect href="/(customer)/(tabs)/home" />;
}
