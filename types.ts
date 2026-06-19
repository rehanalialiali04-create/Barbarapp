/**
 * Shareable TS Interfaces for the Barber Shop Queue Web App
 */

export interface Barber {
  id?: string; // Firebase key
  name: string;
  photoUrl: string;
  ratings?: Record<string, { rating: number; timestamp: number }>;
}

export interface ServiceCategory {
  id?: string; // Firebase key
  name: string;
  price: number;
}

export type TokenStatus = 'pending' | 'calling' | 'expired' | 'completed';

export interface Token {
  id?: string; // Firebase key
  tokenNum: number;
  name: string;
  barberName: string;
  services: string[]; // List of services chosen
  bill: number;       // Calculated total bill
  timestamp: number;  // Timestamp in epoch milliseconds
  status: TokenStatus;
  customerResponse?: 'coming' | 'cancelled' | null;
}
