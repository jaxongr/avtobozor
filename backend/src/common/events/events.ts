/** Domen hodisalari (loose-coupled event bus). */
export const EVENTS = {
  LISTING_APPROVED: 'listing.approved',
  LISTING_SOLD: 'listing.sold',
  PAYMENT_CONFIRMED: 'payment.confirmed',
  BOT_USER_JOINED: 'bot.user.joined',
  CONFIG_UPDATED: 'config.updated',
  // Real-time monitoring → WebSocket
  RIDE_FOUND: 'ride.found',
  LEAD_FOUND: 'lead.found',
  AD_SENT: 'ad.sent',
  CAR_LISTING_FOUND: 'car_listing.found',
} as const;

export interface ConfigUpdatedEvent {
  key: string;
}

export interface RideFoundEvent {
  fromCity: string | null;
  toCity: string | null;
  carModel: string | null;
  seats: number | null;
  direction: string | null;
  phoneRef: string;
  adSent: boolean;
  at: string;
}

export interface CarListingFoundEvent {
  make: string | null;
  year: number | null;
  price: string | null;
  region: string | null;
  at: string;
}

export interface ListingApprovedEvent {
  listingId: string;
}

export interface ListingSoldEvent {
  listingId: string;
}
