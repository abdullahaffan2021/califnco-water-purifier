import React, { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { CALIFNCO_COLORS } from '@califnco/shared';

interface RazorpayCheckoutModalProps {
  visible: boolean;
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  orderNumber: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  onSuccess: (payload: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => void;
  onFailure: (reason: string) => void;
  onClose: () => void;
}

export function RazorpayCheckoutModal({
  visible,
  keyId,
  razorpayOrderId,
  amountPaise,
  orderNumber,
  userName,
  userEmail,
  userPhone,
  onSuccess,
  onFailure,
  onClose,
}: RazorpayCheckoutModalProps) {
  const html = useMemo(
    () => `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#F8F7F4;">
  <p style="color:#0B1F3A;font-weight:600;">Opening Razorpay Test Checkout...</p>
  <script>
    const options = {
      key: ${JSON.stringify(keyId)},
      amount: ${amountPaise},
      currency: "INR",
      name: "Califnco Water Purifier",
      description: "Order ${orderNumber}",
      order_id: ${JSON.stringify(razorpayOrderId)},
      prefill: {
        name: ${JSON.stringify(userName)},
        email: ${JSON.stringify(userEmail)},
        contact: ${JSON.stringify(userPhone)}
      },
      theme: { color: "#0B1F3A" },
      handler: function (response) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: "SUCCESS",
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature
        }));
      },
      modal: {
        ondismiss: function () {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: "DISMISSED" }));
        }
      }
    };
    const rzp = new Razorpay(options);
    rzp.on("payment.failed", function (resp) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: "FAILED",
        reason: resp.error && resp.error.description ? resp.error.description : "Payment failed"
      }));
    });
    rzp.open();
  </script>
</body>
</html>`,
    [keyId, razorpayOrderId, amountPaise, orderNumber, userName, userEmail, userPhone]
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>Secure Payment — {orderNumber}</Text>
          <Pressable onPress={onClose}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>
        <WebView
          source={{ html }}
          onMessage={(e) => {
            try {
              const msg = JSON.parse(e.nativeEvent.data);
              if (msg.type === 'SUCCESS') {
                onSuccess({
                  razorpayOrderId: msg.razorpayOrderId,
                  razorpayPaymentId: msg.razorpayPaymentId,
                  razorpaySignature: msg.razorpaySignature,
                });
              } else if (msg.type === 'FAILED') {
                onFailure(msg.reason || 'Payment failed');
              } else if (msg.type === 'DISMISSED') {
                onClose();
              }
            } catch {
              onFailure('Unexpected checkout response');
            }
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: CALIFNCO_COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: CALIFNCO_COLORS.border,
    backgroundColor: CALIFNCO_COLORS.surface,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: CALIFNCO_COLORS.primary,
  },
  cancel: {
    fontSize: 14,
    fontWeight: '600',
    color: CALIFNCO_COLORS.error,
  },
});
