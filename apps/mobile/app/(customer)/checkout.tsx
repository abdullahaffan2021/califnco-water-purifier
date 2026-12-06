import { CheckoutView } from '../../src/features/shared/CheckoutView';

export default function CustomerCheckout() {
  return (
    <CheckoutView
      addressPickerPath="/(customer)/address-picker"
      ordersPath="/(customer)/(tabs)/orders"
    />
  );
}
