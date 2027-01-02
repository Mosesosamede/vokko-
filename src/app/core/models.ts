import {OrderMatchLineItem, ServiceOperation} from './customer-api.models';

export type LaundryGenderGroup = 'women' | 'men' | 'shared';
export type FulfilmentMode = 'pickup_delivery' | 'self_dropoff';

export type QuestionType =
  | 'text'
  | 'number'
  | 'select'
  | 'single'
  | 'multi'
  | 'boolean';

export interface ServiceQuestion {
  id: string;
  label: string;
  type: QuestionType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  min?: number;
  max?: number;
  dependsOn?: {
    questionId: string;
    value: string | boolean;
  };
}

export interface ItemVariationOption {
  id: string;
  label: string;
  swatchHex?: string;
}

export interface ItemVariationGroup {
  id: string;
  label: string;
  options: ItemVariationOption[];
  source: 'catalogue';
}

export interface SelectedOrderItem {
  serviceId: string;
  productId: string;
  categoryId: string;
  subcategoryId?: string;
  subcategoryName?: string;
  productName: string;
  unitLabel?: string;
  estimatedUnitPrice?: number;
  serviceOperation?: ServiceOperation;
  quantity: number;
  variationQuantities: Record<string, number>;
  notes?: string;
  genderGroup?: LaundryGenderGroup;
  serviceOptionSlug?: string;
  serviceGroupLabel?: string;
}

export interface ServiceGroup {
  id: string;
  slug?: string;
  name: string;
  description?: string;
  icon?: string;
  image?: string;
  sortOrder?: number;
}

export interface ServiceSubcategory {
  id: string;
  categoryId: string;
  slug?: string;
  name: string;
  shortDescription?: string;
  image?: string;
  keywords?: string[];
  sortOrder?: number;
}

export interface ServiceCategory {
  id: string;
  serviceGroupId?: string;
  slug?: string;
  name: string;
  shortDescription: string;
  icon: string;
  image: string;
  sortOrder?: number;
}

export interface ServiceItem {
  id: string;
  slug?: string;
  categoryId: string;
  serviceGroupId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  name: string;
  shortDescription: string;
  unitLabel?: string;
  startingPrice?: number;
  budgetGuidance?: { min: number; max: number };
  durationEstimate: string;
  image: string;
  imageUrls?: string[];
  hasExplicitImage?: boolean;
  keywords?: string[];
  popular?: boolean;
  sortOrder?: number;
  questions: ServiceQuestion[];
  supportedOperations?: ServiceOperation[];
  variationGroup?: ItemVariationGroup;
  backendCategoryId?: string;
  backendProductId?: string;
  backendSubcategoryId?: string;
}

export interface ProviderReview {
  id: string;
  bookingId?: string;
  authorName: string;
  rating: number;
  comment: string;
  dateLabel: string;
  createdAt?: string;
  serviceName: string;
  photoUrl?: string;
  backendReviewId?: string;
}

export interface ProviderFacilityAddress {
  street: string;
  area: string;
  city: string;
  instructions?: string;
  latitude?: number;
  longitude?: number;
}

export interface ProviderBrand {
  id: string;
  name: string;
  initials: string;
  brandTint: string;
  phone: string;
  dispatchContactName: string;
  facilityAddress: ProviderFacilityAddress;
  verified: boolean;
  rating: number;
  reviewCount: number;
  mainCategoryId: string;
  mainCategoryName: string;
  serviceIds: string[];
  operatingAreas: string[];
  distanceByArea: Record<string, number>;
  about: string;
  availability: string;
  coverImage: string;
  portfolioImages: string[];
  reviews: ProviderReview[];
}

export interface SavedAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  street: string;
  area: string;
  city: string;
  state?: string;
  country?: string;
  instructions: string;
  isDefault: boolean;
  formattedAddress?: string;
  recipientName?: string;
  recipientPhone?: string;
  latitude?: number;
  longitude?: number;
  landmark?: string;
  geocodingStatus?: 'unverified' | 'pending' | 'verified' | 'failed';
  geocodedAt?: string | null;
  backendAddressId?: string;
}

export interface NegotiationMessage {
  id: string;
  sender: 'customer' | 'provider';
  senderName: string;
  amount: number;
  message: string;
  timestamp: string;
  status: 'submitted' | 'offered' | 'countered' | 'accepted' | 'declined';
}

export interface ServiceOffer {
  id: string;
  requestId: string;
  providerId: string;
  proposedPrice: number;
  availabilityLabel: string;
  message: string;
  createdAt: string;
  status: 'pending' | 'countered' | 'accepted' | 'declined' | 'expired';
  history: NegotiationMessage[];
  distanceKm?: number;
  subtotalKobo?: number;
  platformFeeKobo?: number;
  deliveryFeeKobo?: number;
  estimatedTotalKobo?: number;
  lineItems?: OrderMatchLineItem[];
  verificationStatus?: string;
  isAvailable?: boolean;
  matchScore?: number;
  ratingAvg?: number;
  reviewCount?: number;
  completedJobsCount?: number;
  providerType?: string;
  branchId?: string;
  branchName?: string;
  branchAddress?: string;
  branchLatitude?: number;
  branchLongitude?: number;
  expiresAt?: string;
}

export type BookingMode = 'book' | 'instant';

export interface DeliveryRecipient {
  fullName: string;
  phone: string;
  relationship?: string;
}

export interface ServiceRequest {
  id: string;
  reference: string;
  categoryId: string;
  serviceId: string;
  serviceName: string;
  bookingMode?: BookingMode;
  preselectedProviderId?: string;
  answers: Record<string, string | number | boolean | string[]>;
  additionalDetails: string;
  specialInstructions: string;
  photos: string[];
  address: SavedAddress;
  deliveryRecipient?: DeliveryRecipient;
  deliveryAddress?: SavedAddress;
  fulfilmentMode?: FulfilmentMode;
  scheduledDate: string;
  scheduledSlot: string;
  flexibleSchedule: boolean;
  budgetAmount: number;
  selectedItems?: SelectedOrderItem[];
  totalItemCount?: number;
  estimatedSubtotal?: number;
  createdAt: string;
  status: 'open' | 'accepted' | 'cancelled';
  backendOrderId?: string;
  backendStatus?: string;
  matchStatus?: 'ready' | 'empty' | 'error';
  matchError?: string;
}

export type BookingStatus =
  | 'upcoming'
  | 'active'
  | 'awaiting_confirmation'
  | 'completed'
  | 'cancelled';

export interface JobProgressStep {
  key:
    | 'confirmed'
    | 'items_received'
    | 'preparing'
    | 'on_the_way'
    | 'arrived'
    | 'in_progress'
    | 'service_completed'
    | 'ready_for_return'
    | 'return_in_progress'
    | 'delivered'
    | 'completed';
  label: string;
  timestamp?: string;
  completed: boolean;
}

export interface BookingChatMessage {
  id: string;
  bookingId: string;
  sender: 'customer' | 'provider';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface Booking {
  id: string;
  reference: string;
  requestId: string;
  offerId: string;
  serviceId: string;
  serviceName: string;
  categoryId: string;
  bookingMode?: BookingMode;
  providerId: string;
  address: SavedAddress;
  deliveryAddress?: SavedAddress;
  deliveryRecipient?: DeliveryRecipient;
  fulfilmentMode?: FulfilmentMode;
  scheduledDate: string;
  scheduledSlot: string;
  agreedPrice: number;
  pickupDeliveryIncluded: boolean;
  pickupFee: number;
  deliveryFee: number;
  platformFee: number;
  noShowFee: number;
  noShowFeeApplied: number;
  agreedPriceKobo?: number;
  platformFeeKobo?: number;
  deliveryFeeKobo?: number;
  pickupFeeKobo?: number;
  returnFeeKobo?: number;
  totalReservedKobo?: number;
  branchName?: string;
  branchAddress?: string;
  branchLatitude?: number;
  branchLongitude?: number;
  pickupConfirmedAt?: string;
  serviceCompletedAt?: string;
  deliveryConfirmedAt?: string;
  payoutHoldUntil?: string;
  deliveryTransactionRef?: string;
  allocationStatus?: string;
  paymentStatus: 'pending' | 'reserved' | 'paid' | 'failed' | 'refunded';
  backendPaymentStatus?: string;
  backendStatus?: string;
  walletReservationId?: string;
  reservedAmount?: number;
  providerSettledAmount?: number;
  riderSettledAmount?: number;
  commissionAmount?: number;
  status: BookingStatus;
  liveLocationEnabled: boolean;
  liveLocationNote?: string;
  progressSteps: JobProgressStep[];
  completionPhotos?: string[];
  customerConfirmed?: boolean;
  reviewed?: boolean;
  createdAt: string;
  backendBookingId?: string;
  backendOrderId?: string;
  backendItems?: Record<string, unknown>[];
  backendHistory?: Record<string, unknown>[];
  backendDispatches?: Record<string, unknown>[];
}

export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank';
  brand: string;
  label: string;
  last4: string;
  expiryOrBank: string;
  isDefault: boolean;
}

export type WalletTransactionType =
  | 'wallet_topup'
  | 'wallet_reservation'
  | 'order_capture'
  | 'provider_settlement'
  | 'rider_settlement'
  | 'reservation_release';

export interface WalletReservation {
  id: string;
  bookingId: string;
  bookingReference: string;
  amount: number;
  status: 'reserved' | 'captured' | 'released';
  transactionRef: string;
  captureTransactionRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SettlementRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  grossAmount: number;
  platformCommission: number;
  providerSettlement: number;
  riderLogisticsSettlement: number;
  status: 'pending_verification' | 'settled' | 'paused_dispute';
  transactionRef?: string;
  settledAt?: string;
}

export interface WalletState {
  availableBalance: number;
  reservedBalance: number;
  reservations: WalletReservation[];
  settlements: SettlementRecord[];
}

export interface TransactionRecord {
  id: string;
  reference: string;
  bookingId: string;
  bookingReference: string;
  description: string;
  amount: number;
  currency?: string;
  dateLabel: string;
  createdAt?: string;
  methodLabel: string;
  channel?: string;
  settlementState?: string;
  rawStatus?: string;
  failureReason?: string;
  source?: 'payment' | 'wallet';
  type?: WalletTransactionType;
  walletEntryId?: string;
  status: 'successful' | 'reserved' | 'captured' | 'released' | 'pending' | 'failed' | 'cancelled' | 'refunded';
}

export type ActivityCategory = 'bookings' | 'offers' | 'payments' | 'updates';

export interface ActivityNotification {
  id: string;
  category: ActivityCategory;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  route: string;
}

export interface SupportTicket {
  id: string;
  reference: string;
  subject: string;
  bookingReference?: string;
  description: string;
  createdAt: string;
  status: 'open' | 'in_review' | 'resolved';
}

export interface CustomerDisputeRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  reason: string;
  description: string;
  submittedAt: string;
  statusLabel: string;
}

export interface CustomerProfile {
  fullName: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  email: string;
  phone: string;
  initials: string;
  photoUrl?: string;
  notifications: {
    bookingUpdates: boolean;
    newOffers: boolean;
    paymentReceipts: boolean;
    promotions: boolean;
  };
}

export interface BookingDraft {
  categoryId: string;
  serviceId: string;
  bookingMode: BookingMode;
  preselectedProviderId?: string;
  selectedItemsByCategory: Record<string, SelectedOrderItem[]>;
  answers: Record<string, string | number | boolean | string[]>;
  additionalDetails: string;
  specialInstructions: string;
  photos: string[];
  addressId: string;
  deliveryAddressId?: string;
  fulfilmentMode?: FulfilmentMode;
  deliveryRecipient?: DeliveryRecipient;
  scheduledDate: string;
  scheduledSlot: string;
  flexibleSchedule: boolean;
  budgetAmount: number | null;
}
