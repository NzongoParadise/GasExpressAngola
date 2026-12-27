export type UserRole = 'CUSTOMER' | 'SELLER' | 'COURIER' | 'ADMIN';
export type OrderStatus = 'PENDING_SELLER' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type DeliveryStatus = 'PENDING_ASSIGNMENT' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'RETURNED';

export interface Seller {
  id: string;
  name: string;
  province: string;
  distanceKm: number;
  open: boolean;
}

export interface Product {
  id: string;
  name: string;
  capacityKg: number;
  price: number;
  stockLabel: string;
}
