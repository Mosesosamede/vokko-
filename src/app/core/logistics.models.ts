export type LogisticsLegType = 'customer_to_provider' | 'provider_to_customer';

export type LogisticsDispatchEventType =
  | 'dispatch_requested'
  | 'rider_assigned'
  | 'rider_accepted'
  | 'rider_heading_to_pickup'
  | 'rider_arrived'
  | 'pickup_requested'
  | 'pickup_confirmed'
  | 'in_transit'
  | 'arrived_at_destination'
  | 'delivered'
  | 'dispatch_failed'
  | 'rider_reassigned'
  | 'dispatch_cancelled'
  | 'customer_unavailable'
  | 'pickup_timeout'
  | 'recipient_refused'
  | 'recipient_unreachable'
  | 'delivery_timeout'
  | 'customer_confirmation_timeout_fallback';

export type CustomerLogisticsState =
  | 'pickup_scheduled'
  | 'dispatch_requested'
  | 'finding_rider'
  | 'rider_assigned'
  | 'rider_on_the_way'
  | 'rider_arrived'
  | 'awaiting_pickup_confirmation'
  | 'items_collected'
  | 'items_in_transit'
  | 'awaiting_delivery_confirmation'
  | 'items_delivered_to_provider'
  | 'items_delivered_to_recipient'
  | 'exception_review'
  | 'dispatch_failed'
  | 'dispatch_cancelled';

export type VerificationStatus =
  | 'not_requested'
  | 'pending'
  | 'verified'
  | 'disputed'
  | 'timed_out'
  | 'support_override';

export type RiderPayoutStatus =
  | 'not_eligible'
  | 'pending_verification'
  | 'eligible'
  | 'processing'
  | 'released'
  | 'paused_dispute'
  | 'escalated_timeout'
  | 'failed';

export type LogisticsExceptionType =
  | 'pickup_not_happened'
  | 'customer_unavailable'
  | 'pickup_non_response'
  | 'recipient_refused'
  | 'recipient_unreachable'
  | 'delivery_disputed'
  | 'delivery_non_response'
  | 'dispatch_failed_or_cancelled';

export interface LogisticsContactEndpoint {
  name: string;
  roleLabel: string;
  phone?: string;
  phoneAuthorized: boolean;
  addressLine: string;
  area: string;
  city: string;
  instructions?: string;
  isAlternateRecipient?: boolean;
}

export interface AssignedRiderInfo {
  riderId: string;
  name: string;
  distanceFromPickupKm?: number;
  etaMinutes?: number;
  phone?: string;
  phoneAuthorized?: boolean;
  chatSupported?: boolean;
  liveCoords?: {x: number; y: number};
}

export interface PickupVerificationRecord {
  status: VerificationStatus;
  requestedAt?: string;
  confirmedAt?: string;
  confirmedByName?: string;
  confirmedByRole?: 'customer' | 'support';
  disputeReason?: string;
  riderLockedFromDeparture: boolean;
}

export interface DeliveryVerificationRecord {
  status: VerificationStatus;
  riderMarkedDeliveredAt?: string;
  requestedAt?: string;
  confirmedAt?: string;
  confirmedByName?: string;
  confirmedByRole?: 'customer' | 'designated_recipient' | 'provider' | 'support';
  deliveryReference?: string;
  proofOfDeliveryRef?: string;
  disputeReason?: string;
  responseDeadlineLabel?: string;
  confirmationTimeoutMinutes?: number;
  fallbackNotifiedCustomerAt?: string;
  fallbackTriggeredAt?: string;
}

export interface RiderPayoutRecord {
  agreedRiderFee: number;
  currency: 'NGN';
  payoutStatus: RiderPayoutStatus;
  payoutProvider: string;
  eligibleAt?: string;
  processedAt?: string;
  transactionReference?: string;
  failureOrPauseReason?: string;
}

export interface SupportAuditRecord {
  id: string;
  action: string;
  actorName: string;
  actorRole: 'support_agent' | 'system_timeout';
  reason: string;
  exceptionType: LogisticsExceptionType;
  supportTicketRef: string;
  timestamp: string;
}

export interface LogisticsTimelineEntry {
  id: string;
  event: LogisticsDispatchEventType | 'customer_pickup_verified' | 'customer_pickup_disputed' | 'recipient_delivery_verified' | 'recipient_delivery_disputed' | 'payout_released' | 'support_override';
  state: CustomerLogisticsState;
  label: string;
  detail: string;
  timestamp: string;
  isError?: boolean;
}

export interface ExternalDispatchContactPayload {
  name: string;
  phone?: string;
  address: string;
  area: string;
  city: string;
  instructions?: string;
}

export interface BackendDispatchApiPayload {
  external_reference: string;
  leg_type: LogisticsLegType;
  pickup: ExternalDispatchContactPayload;
  delivery: ExternalDispatchContactPayload;
  scheduled_window: string;
  agreed_rider_fee_ngn: number;
  metadata: {
    booking_id: string;
    booking_reference: string;
    service_name: string;
    priority: 'standard' | 'priority';
  };
}

export interface LogisticsDispatchLeg {
  id: string;
  dispatchId: string | null;
  bookingId: string;
  bookingReference: string;
  legType: LogisticsLegType;
  legTitle: string;
  legSubtitle: string;
  state: CustomerLogisticsState;
  lastEvent: LogisticsDispatchEventType | null;
  isSimulated: boolean;
  scheduledWindowLabel: string;
  pickupContact: LogisticsContactEndpoint;
  deliveryContact: LogisticsContactEndpoint;
  rider: AssignedRiderInfo | null;
  liveLocationSupported: boolean;
  pickupCoords?: {x: number; y: number};
  destinationCoords?: {x: number; y: number};
  pickupVerification: PickupVerificationRecord;
  deliveryVerification: DeliveryVerificationRecord;
  payout: RiderPayoutRecord;
  activeException?: {
    type: LogisticsExceptionType;
    summary: string;
    reportedAt: string;
    escalatedToSupport: boolean;
    supportTicketRef?: string;
  };
  auditTrail: SupportAuditRecord[];
  timeline: LogisticsTimelineEntry[];
  failureReason?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
  mappedPayloadSummary?: BackendDispatchApiPayload;
}

export interface BookingLogisticsRecord {
  bookingId: string;
  eligible: boolean;
  serviceCompletedForReturn: boolean;
  legs: Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>;
  realtimeChannel: string;
  realtimeConnected: boolean;
  lastSyncedAt?: string;
}

export interface LogisticsCreateDispatchInput {
  bookingId: string;
  bookingReference: string;
  serviceName: string;
  priority: 'standard' | 'priority';
  legType: LogisticsLegType;
  scheduledWindowLabel: string;
  agreedRiderFee: number;
  pickupContact: LogisticsContactEndpoint;
  deliveryContact: LogisticsContactEndpoint;
}

export interface LogisticsSimulateEventInput {
  bookingId: string;
  legType: LogisticsLegType;
  dispatchId: string;
  event: LogisticsDispatchEventType;
  liveLocationSupported?: boolean;
  distanceFromPickupKm?: number;
  failureReason?: string;
}

export interface VerifyPickupRequest {
  bookingId: string;
  legType: LogisticsLegType;
  confirmed: boolean;
  actorName: string;
  disputeReason?: string;
}

export interface VerifyDeliveryRequest {
  bookingId: string;
  legType: LogisticsLegType;
  confirmed: boolean;
  actorName: string;
  actorRole: 'customer' | 'designated_recipient' | 'provider';
  proofOfDeliveryRef?: string;
  disputeReason?: string;
}

export interface SupportOverrideRequest {
  bookingId: string;
  legType: LogisticsLegType;
  overrideType: 'pickup_override' | 'delivery_override' | 'release_paused_payout';
  agentName: string;
  reason: string;
}
