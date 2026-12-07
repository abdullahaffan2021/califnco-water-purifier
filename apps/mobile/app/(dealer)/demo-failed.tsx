import { DemoPaymentFailedView } from '../../src/features/shared/DemoPaymentFailedView';

export default function DealerDemoFailed() {
  return (
    <DemoPaymentFailedView
      checkoutPath="/(dealer)/checkout"
      cartPath="/(dealer)/(tabs)/cart"
    />
  );
}
