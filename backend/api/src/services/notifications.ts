import admin from 'firebase-admin';
import type { NotificationType } from '@califnco/shared';
import { getDb, getMessagingAdmin } from '../config/firebase';

interface DispatchNotificationInput {
  userId: string;
  userEmail?: string;
  userPhone?: string;
  title: string;
  body: string;
  type: NotificationType;
  referenceId: string;
}

export async function dispatchNotification(input: DispatchNotificationInput): Promise<{
  notificationId: string;
  channels: { push: boolean; email: boolean; sms: boolean };
}> {
  const db = getDb();
  const notifRef = db.collection('notifications').doc();

  const channels = {
    push: false,
    email: false,
    sms: false,
  };

  // 1. FCM Push Notification
  try {
    const tokensSnap = await db
      .collection('deviceTokens')
      .where('uid', '==', input.userId)
      .get();

    const tokens = tokensSnap.docs
      .map((d) => d.data().token as string)
      .filter(Boolean);

    if (tokens.length > 0) {
      const response = await getMessagingAdmin().sendEachForMulticast({
        tokens,
        notification: {
          title: input.title,
          body: input.body,
        },
        data: {
          type: input.type,
          referenceId: input.referenceId,
        },
      });
      channels.push = response.successCount > 0;
    }
  } catch {
    channels.push = false;
  }

  // 2. EmailJS (if configured)
  const emailJsService = process.env.EMAILJS_SERVICE_ID;
  const emailJsTemplate = process.env.EMAILJS_TEMPLATE_ID;
  const emailJsPublic = process.env.EMAILJS_PUBLIC_KEY;
  const emailJsPrivate = process.env.EMAILJS_PRIVATE_KEY;

  if (input.userEmail && emailJsService && emailJsTemplate && emailJsPublic) {
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: emailJsService,
          template_id: emailJsTemplate,
          user_id: emailJsPublic,
          accessToken: emailJsPrivate || undefined,
          template_params: {
            to_email: input.userEmail,
            title: input.title,
            message: input.body,
            reference_id: input.referenceId,
          },
        }),
      });
      channels.email = res.ok;
    } catch {
      channels.email = false;
    }
  }

  // 3. TextBee SMS (if configured)
  const textBeeKey = process.env.TEXTBEE_API_KEY;
  const textBeeDevice = process.env.TEXTBEE_DEVICE_ID;
  if (input.userPhone && textBeeKey && textBeeDevice) {
    try {
      const phone = input.userPhone.startsWith('+') ? input.userPhone : `+91${input.userPhone}`;
      const res = await fetch(
        `https://api.textbee.dev/api/v1/gateway/devices/${textBeeDevice}/send-sms`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': textBeeKey,
          },
          body: JSON.stringify({
            recipients: [phone],
            message: `${input.title}: ${input.body}`,
          }),
        }
      );
      channels.sms = res.ok;
    } catch {
      channels.sms = false;
    }
  }

  // 4. Persist notification history in Firestore
  await notifRef.set({
    id: notifRef.id,
    userId: input.userId,
    title: input.title,
    body: input.body,
    type: input.type,
    referenceId: input.referenceId,
    channels,
    isRead: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { notificationId: notifRef.id, channels };
}
