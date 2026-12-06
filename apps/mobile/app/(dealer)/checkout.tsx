import { CheckoutView } from '../../src/features/shared/CheckoutView';

export default function DealerCheckout() {
  return (
    <CheckoutView
      addressPickerPath="/(dealer)/address-picker"
      ordersPath="/(dealer)/(tabs)/orders"
    />
  );
}
