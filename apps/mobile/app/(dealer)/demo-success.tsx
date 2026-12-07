import { DemoPaymentSuccessView } from '../../src/features/shared/DemoPaymentSuccessView';

export default function DealerDemoSuccess() {
  return (
    <DemoPaymentSuccessView
      homePath="/(dealer)/(tabs)/dashboard"
      ordersPath="/(dealer)/(tabs)/orders"
    />
  );
}
