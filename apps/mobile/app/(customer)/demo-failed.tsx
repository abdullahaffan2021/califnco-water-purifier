import { DemoPaymentFailedView } from '../../src/features/shared/DemoPaymentFailedView';

export default function CustomerDemoFailed() {
  return (
    <DemoPaymentFailedView
      checkoutPath="/(customer)/checkout"
      cartPath="/(customer)/(tabs)/cart"
    />
  );
}
