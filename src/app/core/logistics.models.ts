export type LogisticsLegType = 'customer_to_provider' | 'provider_to_customer';

export type LogisticsDispatchEventType =
  | 'dispatch_requested'
  | 'rider_assigned'
  | 'rider_accepted'
  | 'rider_heading_to_pickup'
  | 'rider_arrived'
  | 'pickup_confirmed'
  | 'in_transit'
  | 'delivered'
  | 'dispatch_failed'
  | 'rider_reassigned'
  | 'dispatch_cancelled';

export type CustomerLogisticsState =
  | 'pickup_scheduled'
  | 'dispatch_requested'
  | 'finding_rider'
  | 'rider_assigned'
  | 'rider_on_the_way'
  | 'rider_arriving'
  | 'rider_arrived'
  | 'items_collected'
  | 'items_in_transit'
  | 'items_delivered_to_provider'
  | 'items_delivered_to_recipient'
  | 'dispatch_failed'
  | 'dispatch_cancelled';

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
  photoUrl?: string;
  vehicleType: string;
  vehicleRegistration?: string;
  etaLabel?: string;
  contactSupported: boolean;
  contactAuthorized: boolean;
  contactPhone?: string;
}

export interface LogisticsTrackingArea {
  supported: boolean;
  corridorLabel?: string;
  statusSummary?: string;
  progressPercent?: number;
  updatedAt?: string;
}

export interface LogisticsTimelineEntry {
  id: string;
  event: LogisticsDispatchEventType;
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

/**
 * Backend-mapped external logistics API request payload.
 * Constructed strictly on the server (src/server.ts) so Vokko internal models
 * map cleanly into the provider's API contract without exposing credentials.
 */
export interface BackendDispatchApiPayload {
  external_reference: string;
  leg_type: LogisticsLegType;
  pickup: ExternalDispatchContactPayload;
  delivery: ExternalDispatchContactPayload;
  scheduled_window: string;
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
  etaLabel?: string;
  pickupContact: LogisticsContactEndpoint;
  deliveryContact: LogisticsContactEndpoint;
  rider: AssignedRiderInfo | null;
  liveLocationSupported: boolean;
  trackingArea?: LogisticsTrackingArea;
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
  pickupContact: LogisticsContactEndpoint;
  deliveryContact: LogisticsContactEndpoint;
}

export interface LogisticsSimulateEventInput {
  bookingId: string;
  legType: LogisticsLegType;
  dispatchId: string;
  event: LogisticsDispatchEventType;
  liveLocationSupported?: boolean;
  failureReason?: string;
}
