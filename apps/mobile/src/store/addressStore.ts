import { create } from 'zustand';
import type { Address } from '@califnco/shared';

interface AddressSelectionState {
  selectedAddressId: string;
  optimisticAddress: Address | null;
  setSelectedAddressId: (id: string) => void;
  setOptimisticAddress: (addr: Address | null) => void;
  clearAddressSelection: () => void;
}

export const useAddressStore = create<AddressSelectionState>((set) => ({
  selectedAddressId: '',
  optimisticAddress: null,
  setSelectedAddressId: (id) => set({ selectedAddressId: id }),
  setOptimisticAddress: (addr) => set({ optimisticAddress: addr }),
  clearAddressSelection: () => set({ selectedAddressId: '', optimisticAddress: null }),
}));
