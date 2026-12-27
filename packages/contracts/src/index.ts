export type UserRole = 'CUSTOMER' | 'SELLER' | 'COURIER' | 'ADMIN';

export type OrderStatus =
  | 'PENDING_SELLER'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED';

export type DeliveryStatus =
  | 'PENDING_ASSIGNMENT'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED';

export interface Seller {
  id: string;
  name: string;
  latitude: string | null;
  longitude: string | null;
  hasAvailableStock: boolean;
}

export interface Product {
  id: string;
  sellerProductId: string;
  name: string;
  capacityKg: string;
  /** Decimal string in AOA/Kz; never use binary floating point for money. */
  price: string;
  availableQuantity: number;
  available: boolean;
  stockLabel: string;
}
