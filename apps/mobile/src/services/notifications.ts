import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerDevicePushToken(uid: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      return null;
    }

    const tokenData = await Notifications.getDevicePushTokenAsync();
    const token = String(tokenData.data);
    if (!token) return null;

    const tokenId = `${uid}_${token.slice(-16).replace(/[^a-zA-Z0-9]/g, '')}`;
    await setDoc(
      doc(db, 'deviceTokens', tokenId),
      {
        uid,
        token,
        platform: 'android',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return token;
  } catch {
    return null;
  }
}
