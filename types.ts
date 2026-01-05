
export interface SponsorshipTier {
  name: string;
  cost: number;
  totalStands: number;
  color: string;
}

export type PaymentMethod = 'transferencia' | 'tarjeta' | 'efectivo';

export interface Payment {
  id: string;
  amount: number;
  date: string; // ISO date string
  method: PaymentMethod;
  reference?: string;
  attachment?: string; // Base64 Data URL
}

export interface Sponsor {
  id: string;
  name: string;
  tierName: string;
  payments: Payment[];
  agreedCost?: number;
  discount?: number; // Percentage
  commitmentForm?: string; // Base64 Data URL for commitment form
  logo?: string; // Base64 Data URL for sponsor's logo
}

export interface WaitingListEntry {
  id: string;
  companyName: string;
  desiredTier: string;
}