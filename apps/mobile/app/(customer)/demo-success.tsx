import { DemoPaymentSuccessView } from '../../src/features/shared/DemoPaymentSuccessView';

export default function CustomerDemoSuccess() {
  return (
    <DemoPaymentSuccessView
      homePath="/(customer)/(tabs)/home"
      ordersPath="/(customer)/(tabs)/orders"
    />
  );
}
