import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, {type Response} from 'express';
import {join} from 'node:path';
import type {
  AssignedRiderInfo,
  BackendDispatchApiPayload,
  CustomerLogisticsState,
  LogisticsContactEndpoint,
  LogisticsCreateDispatchInput,
  LogisticsDispatchEventType,
  LogisticsDispatchLeg,
  LogisticsExceptionType,
  LogisticsLegType,
  LogisticsSimulateEventInput,
  LogisticsTimelineEntry,
  SupportAuditRecord,
  SupportOverrideRequest,
  VerifyDeliveryRequest,
  VerifyPickupRequest,
} from './app/core/logistics.models';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({limit: '1mb'}));

// ============================================================================
// Vokko Customer Backend Proxy (/api/v1/* -> VOKKO_API_BASE_URL)
// Strictly scoped to Customer endpoints (excluding wallet & logistics per user).
// ============================================================================
function getVokkoApiBaseUrl(): string {
  return (
    process.env['VOKKO_API_BASE_URL'] || 'https://vokko-api-staging.onrender.com'
  )
    .trim()
    .replace(/\/+$/, '');
}

const CUSTOMER_ALLOWED_V1_PATTERNS: RegExp[] = [
  /^\/api\/v1\/health$/,
  /^\/api\/v1\/notifications\/firebase-config$/,
  /^\/api\/v1\/customer\/auth\/(register|login|refresh|verify-email|verify-phone|forgot-password|reset-password|logout|me)$/,
  /^\/api\/v1\/customer\/profile(\/booking-history)?$/,
  /^\/api\/v1\/customer\/addresses(\/[A-Za-z0-9._-]+)?$/,
  /^\/api\/v1\/customer\/locations\/(search|reverse|map-config)$/,
  /^\/api\/v1\/customer\/providers\/[A-Za-z0-9._-]+$/,
  /^\/api\/v1\/customer\/storage\/signed-(upload|download)$/,
  /^\/api\/v1\/customer\/categories$/,
  /^\/api\/v1\/customer\/products(\/[A-Za-z0-9._-]+)?$/,
  /^\/api\/v1\/customer\/services$/,
  /^\/api\/v1\/customer\/orders$/,
  /^\/api\/v1\/customer\/orders\/[A-Za-z0-9._-]+(\/(cancel|book|matches(\/refresh)?))?$/,
  /^\/api\/v1\/customer\/bookings$/,
  /^\/api\/v1\/customer\/bookings\/[A-Za-z0-9._-]+(\/(cancel|disputes))?$/,
  /^\/api\/v1\/customer\/notifications$/,
  /^\/api\/v1\/customer\/notifications\/devices$/,
  /^\/api\/v1\/customer\/notifications\/test-push$/,
  /^\/api\/v1\/customer\/notifications\/[A-Za-z0-9._-]+\/read$/,
  /^\/api\/v1\/customer\/reviews(\/[A-Za-z0-9._-]+\/report)?$/,
];

function isAllowedCustomerV1Path(pathname: string): boolean {
  if (pathname.includes('..') || pathname.includes('//') || pathname.includes('@')) {
    return false;
  }
  return CUSTOMER_ALLOWED_V1_PATTERNS.some((pattern) => pattern.test(pathname));
}

function makeApiError(
  statusCode: number,
  errorCode: string,
  message: string | string[],
  path: string,
) {
  return {
    success: false as const,
    statusCode,
    errorCode,
    message,
    path,
    timestamp: new Date().toISOString(),
  };
}

app.use('/api/v1', async (req, res) => {
  const fullPath = `/api/v1${req.path === '/' ? '' : req.path}`;
  if (!isAllowedCustomerV1Path(fullPath)) {
    res
      .status(403)
      .json(
        makeApiError(
          403,
          'Forbidden',
          'Endpoint is not enabled in the Customer API client.',
          req.originalUrl,
        ),
      );
    return;
  }

  let upstreamBase: URL;
  let targetUrl: URL;
  try {
    upstreamBase = new URL(getVokkoApiBaseUrl());
    const queryIndex = req.originalUrl.indexOf('?');
    const search = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
    targetUrl = new URL(`${fullPath}${search}`, upstreamBase);
    if (targetUrl.origin !== upstreamBase.origin) {
      throw new Error('Origin mismatch');
    }
  } catch {
    res
      .status(400)
      .json(makeApiError(400, 'Bad Request', 'Invalid upstream API target.', req.originalUrl));
    return;
  }

  const method = req.method.toUpperCase();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) {
    res
      .status(405)
      .json(makeApiError(405, 'Method Not Allowed', `Method ${method} is not allowed.`, req.originalUrl));
    return;
  }

  const forwardHeaders: Record<string, string> = {
    Accept: 'application/json',
  };
  const authHeader = req.header('authorization');
  if (authHeader) {
    forwardHeaders['Authorization'] = authHeader;
  }
  const hasBody = method === 'POST' || method === 'PATCH' || (method === 'DELETE' && req.body && Object.keys(req.body).length > 0);
  if (hasBody) {
    forwardHeaders['Content-Type'] = 'application/json';
  }

  try {
    const upstreamRes = await fetch(targetUrl.toString(), {
      method,
      headers: forwardHeaders,
      body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
      signal: AbortSignal.timeout(25000),
    });

    const rawText = await upstreamRes.text();
    let parsed: unknown = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (parsed !== null) {
      res.status(upstreamRes.status).json(parsed);
      return;
    }

    if (upstreamRes.ok) {
      res.status(upstreamRes.status).json({ok: true});
      return;
    }

    res
      .status(upstreamRes.status)
      .json(
        makeApiError(
          upstreamRes.status,
          upstreamRes.statusText || 'UpstreamError',
          rawText || 'Upstream backend returned an empty error response.',
          req.originalUrl,
        ),
      );
  } catch (err: unknown) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    res
      .status(isTimeout ? 504 : 502)
      .json(
        makeApiError(
          isTimeout ? 504 : 502,
          isTimeout ? 'Gateway Timeout' : 'Bad Gateway',
          isTimeout
            ? 'Staging API took too long to respond (service may be waking up). Please try again.'
            : 'Unable to reach Vokko Customer API server.',
          req.originalUrl,
        ),
      );
  }
});

// Server-only gateway configs (never exposed to browser)
const LOGISTICS_GATEWAY_CONFIG = {
  apiUrl: process.env['LOGISTICS_API_URL'] || '',
  apiKey: process.env['LOGISTICS_API_KEY'] || '',
  webhookSecret: process.env['LOGISTICS_WEBHOOK_SECRET'] || '',
};

const PAYOUT_GATEWAY_CONFIG = {
  apiUrl: process.env['PAYOUT_API_URL'] || '',
  apiKey: process.env['PAYOUT_API_KEY'] || '',
  supportOverrideKey: process.env['LOGISTICS_SUPPORT_OVERRIDE_KEY'] || '',
};

const ACTIVE_TERMINAL_STATES: ReadonlySet<CustomerLogisticsState> = new Set([
  'items_delivered_to_provider',
  'items_delivered_to_recipient',
  'dispatch_failed',
  'dispatch_cancelled',
]);

// Server-side dispatch registry (authoritative state store during server lifetime)
const serverBookingLegs = new Map<string, Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>>();
const sseClientsByBooking = new Map<string, Set<Response>>();

interface ServerWalletReservation {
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

interface ServerSettlementRecord {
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

interface ServerWalletTransaction {
  id: string;
  reference: string;
  bookingId: string;
  bookingReference: string;
  description: string;
  amount: number;
  dateLabel: string;
  methodLabel: string;
  type:
    | 'wallet_topup'
    | 'wallet_reservation'
    | 'order_capture'
    | 'provider_settlement'
    | 'rider_settlement'
    | 'reservation_release';
  walletEntryId: string;
  status: 'successful' | 'reserved' | 'captured' | 'released' | 'pending' | 'failed';
}

const serverWallet = {
  availableBalance: 45000,
  reservedBalance: 0,
  reservations: new Map<string, ServerWalletReservation>(),
  settlements: new Map<string, ServerSettlementRecord>(),
  transactions: [] as ServerWalletTransaction[],
};

const AREA_MAP_COORDS: Record<string, {x: number; y: number}> = {
  'Victoria Island': {x: 56, y: 64},
  Ikoyi: {x: 64, y: 42},
  'Lekki Phase 1': {x: 78, y: 68},
  Yaba: {x: 34, y: 34},
  Surulere: {x: 24, y: 46},
  Ikeja: {x: 28, y: 18},
  'Oniru Estate': {x: 68, y: 74},
};

function coordsForArea(area?: string): {x: number; y: number} {
  if (!area) return {x: 52, y: 56};
  return AREA_MAP_COORDS[area] ?? {x: 52, y: 56};
}

// Simulated external API rider directory (only surfaced when external logistics API confirms)
const SIMULATED_RIDERS: AssignedRiderInfo[] = [
  {
    riderId: 'rdr-ext-408',
    name: 'Michael Rutherford',
    phone: '+234 809 331 4408',
    phoneAuthorized: true,
    chatSupported: true,
  },
  {
    riderId: 'rdr-ext-719',
    name: 'Sadiq Abdullahi',
    phone: '+234 805 712 8819',
    phoneAuthorized: true,
    chatSupported: true,
  },
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-NG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function makeSupportTicketRef(): string {
  return `SUP-${Math.floor(1000 + Math.random() * 8999)}`;
}

function makeDeliveryRef(): string {
  return `DLV-${Math.floor(100000 + Math.random() * 899999)}`;
}

function makePayoutRef(): string {
  return `PAY-${Math.floor(1000000 + Math.random() * 8999999)}`;
}

function isLegActive(leg?: LogisticsDispatchLeg): boolean {
  if (!leg || !leg.dispatchId) {
    return false;
  }
  return !ACTIVE_TERMINAL_STATES.has(leg.state);
}

function isPickupVerified(leg: LogisticsDispatchLeg): boolean {
  return (
    leg.pickupVerification.status === 'verified' ||
    leg.pickupVerification.status === 'support_override'
  );
}

function isDeliveryVerified(leg: LogisticsDispatchLeg): boolean {
  return (
    leg.deliveryVerification.status === 'verified' ||
    leg.deliveryVerification.status === 'support_override'
  );
}

function sanitizeContactForExternalApi(
  contact: LogisticsContactEndpoint,
): BackendDispatchApiPayload['pickup'] {
  return {
    name: contact.name.trim(),
    phone: contact.phoneAuthorized && contact.phone ? contact.phone.trim() : undefined,
    address: contact.addressLine.trim(),
    area: contact.area.trim(),
    city: contact.city.trim(),
    instructions: contact.instructions?.trim() || undefined,
  };
}

function mapBookingToExternalDispatchPayload(
  input: LogisticsCreateDispatchInput,
  dispatchRef: string,
): BackendDispatchApiPayload {
  return {
    external_reference: dispatchRef,
    leg_type: input.legType,
    pickup: sanitizeContactForExternalApi(input.pickupContact),
    delivery: sanitizeContactForExternalApi(input.deliveryContact),
    scheduled_window: input.scheduledWindowLabel,
    agreed_rider_fee_ngn: input.agreedRiderFee,
    metadata: {
      booking_id: input.bookingId,
      booking_reference: input.bookingReference,
      service_name: input.serviceName,
      priority: input.priority,
    },
  };
}

function broadcastBookingUpdate(bookingId: string, leg: LogisticsDispatchLeg): void {
  const clients = sseClientsByBooking.get(bookingId);
  if (!clients?.size) return;
  const payload = `event: dispatch_update\ndata: ${JSON.stringify(leg)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

function applyLogisticsApiEvent(
  leg: LogisticsDispatchLeg,
  event: LogisticsDispatchEventType,
  options?: {
    liveLocationSupported?: boolean;
    distanceFromPickupKm?: number;
    failureReason?: string;
  },
): {ok: true; leg: LogisticsDispatchLeg} | {ok: false; status: number; error: string} {
  const ts = nowTimeLabel();
  let nextState: CustomerLogisticsState = leg.state;
  let nextRider: AssignedRiderInfo | null = leg.rider ? {...leg.rider} : null;
  let liveLocationSupported = leg.liveLocationSupported;
  let pickupVerification = {...leg.pickupVerification};
  let deliveryVerification = {...leg.deliveryVerification};
  let payout = {...leg.payout};
  let activeException = leg.activeException;
  let auditTrail = [...leg.auditTrail];
  let label = '';
  let detail = '';
  let isError = false;
  let failureReason = leg.failureReason;
  let cancellationReason = leg.cancellationReason;

  // Guard: Rider cannot depart or complete delivery while pickup remains unverified
  if (
    (event === 'in_transit' ||
      event === 'arrived_at_destination' ||
      event === 'delivered') &&
    !isPickupVerified(leg)
  ) {
    return {
      ok: false,
      status: 409,
      error:
        'Pickup has not been verified by the customer. Rider cannot leave with items or mark delivery before pickup confirmation (unless authorized support override is recorded).',
    };
  }

  switch (event) {
    case 'dispatch_requested': {
      nextState = 'finding_rider';
      nextRider = null;
      liveLocationSupported = false;
      label = 'Finding a rider';
      detail = 'Dispatch requested. Waiting for logistics partner confirmation.';
      break;
    }
    case 'rider_assigned':
    case 'rider_accepted': {
      const candidate =
        nextRider && nextRider.riderId === SIMULATED_RIDERS[0].riderId
          ? SIMULATED_RIDERS[1]
          : SIMULATED_RIDERS[0];
      const liveSupported = options?.liveLocationSupported ?? true;
      const pickup = leg.pickupCoords ?? coordsForArea(leg.pickupContact.area);
      nextState = 'rider_assigned';
      nextRider = {
        riderId: candidate.riderId,
        name: candidate.name,
        etaMinutes: liveSupported ? 6 : undefined,
        distanceFromPickupKm: undefined,
        phone: candidate.phone,
        phoneAuthorized: candidate.phoneAuthorized,
        chatSupported: candidate.chatSupported,
        liveCoords: liveSupported
          ? {
              x: Math.max(12, Math.min(88, pickup.x - 14)),
              y: Math.max(12, Math.min(88, pickup.y - 10)),
            }
          : undefined,
      };
      liveLocationSupported = liveSupported;
      activeException = undefined;
      label = 'Rider assigned';
      detail = `Rider ${candidate.name} confirmed.`;
      break;
    }
    case 'rider_heading_to_pickup': {
      const baseCandidate = SIMULATED_RIDERS[0];
      if (!nextRider) {
        nextRider = {
          riderId: baseCandidate.riderId,
          name: baseCandidate.name,
          phone: baseCandidate.phone,
          phoneAuthorized: baseCandidate.phoneAuthorized,
          chatSupported: baseCandidate.chatSupported,
        };
      }
      const liveSupported = options?.liveLocationSupported ?? true;
      const pickup = leg.pickupCoords ?? coordsForArea(leg.pickupContact.area);
      const distKm = options?.distanceFromPickupKm ?? 1.8;
      liveLocationSupported = liveSupported;
      nextRider = {
        riderId: nextRider.riderId,
        name: nextRider.name,
        phone: nextRider.phone ?? baseCandidate.phone,
        phoneAuthorized: nextRider.phoneAuthorized ?? baseCandidate.phoneAuthorized,
        chatSupported: nextRider.chatSupported ?? baseCandidate.chatSupported,
        etaMinutes: liveSupported ? Math.max(2, Math.round(distKm * 2.4)) : undefined,
        distanceFromPickupKm: liveSupported ? distKm : undefined,
        liveCoords: liveSupported
          ? {
              x: Math.max(12, Math.min(88, pickup.x - 8)),
              y: Math.max(12, Math.min(88, pickup.y - 6)),
            }
          : undefined,
      };
      nextState = 'rider_on_the_way';
      activeException = undefined;
      label = 'Your rider is on the way';
      detail = liveSupported
        ? `Your rider will arrive in ${nextRider.etaMinutes} minutes.`
        : `Rider ${nextRider.name} is heading to your pickup location.`;
      break;
    }
    case 'rider_arrived':
    case 'pickup_requested': {
      const baseCandidate = SIMULATED_RIDERS[0];
      if (!nextRider) {
        nextRider = {
          riderId: baseCandidate.riderId,
          name: baseCandidate.name,
          phone: baseCandidate.phone,
          phoneAuthorized: baseCandidate.phoneAuthorized,
          chatSupported: baseCandidate.chatSupported,
        };
      }
      const pickup = leg.pickupCoords ?? coordsForArea(leg.pickupContact.area);
      liveLocationSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
      nextRider = {
        riderId: nextRider.riderId,
        name: nextRider.name,
        phone: nextRider.phone ?? baseCandidate.phone,
        phoneAuthorized: nextRider.phoneAuthorized ?? baseCandidate.phoneAuthorized,
        chatSupported: nextRider.chatSupported ?? baseCandidate.chatSupported,
        etaMinutes: liveLocationSupported ? 1 : undefined,
        distanceFromPickupKm: liveLocationSupported ? 0.1 : undefined,
        liveCoords: liveLocationSupported ? pickup : undefined,
      };
      nextState = 'awaiting_pickup_confirmation';
      pickupVerification = {
        ...pickupVerification,
        status: 'pending',
        requestedAt: pickupVerification.requestedAt ?? ts,
        riderLockedFromDeparture: true,
      };
      activeException = undefined;
      label = 'Pickup verification requested';
      detail = `Rider ${nextRider.name} arrived. Waiting for customer confirmation before departure.`;
      break;
    }
    case 'pickup_confirmed': {
      // Logistics API alone cannot bypass customer pickup verification!
      if (!isPickupVerified(leg)) {
        nextState = 'awaiting_pickup_confirmation';
        pickupVerification = {
          ...pickupVerification,
          status: 'pending',
          requestedAt: pickupVerification.requestedAt ?? ts,
          riderLockedFromDeparture: true,
        };
        label = 'Awaiting customer pickup verification';
        detail =
          'Rider indicated collection, but customer verification is required before proceeding.';
      } else {
        nextState = 'items_collected';
        label = 'Items collected';
        detail = 'Pickup confirmed by customer.';
      }
      break;
    }
    case 'in_transit': {
      nextState = 'items_in_transit';
      const liveSupported = options?.liveLocationSupported ?? true;
      const pickup = leg.pickupCoords ?? coordsForArea(leg.pickupContact.area);
      const dest = leg.destinationCoords ?? coordsForArea(leg.deliveryContact.area);
      liveLocationSupported = liveSupported;
      if (nextRider) {
        nextRider = {
          ...nextRider,
          etaMinutes: liveSupported ? 8 : undefined,
          distanceFromPickupKm: undefined,
          liveCoords: liveSupported
            ? {
                x: Math.round((pickup.x + dest.x) / 2),
                y: Math.round((pickup.y + dest.y) / 2),
              }
            : undefined,
        };
      }
      activeException = undefined;
      label = 'Items in transit';
      detail = `Rider ${nextRider?.name ?? ''} is heading to ${leg.deliveryContact.name}.`;
      break;
    }
    case 'arrived_at_destination':
    case 'delivered': {
      // IMPORTANT: Never release payout or capture payment merely because rider marks delivered!
      nextState = 'awaiting_delivery_confirmation';
      const dest = leg.destinationCoords ?? coordsForArea(leg.deliveryContact.area);
      const liveSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
      liveLocationSupported = liveSupported;
      if (nextRider) {
        nextRider = {
          ...nextRider,
          etaMinutes: liveSupported ? 0 : undefined,
          distanceFromPickupKm: undefined,
          liveCoords: liveSupported ? dest : undefined,
        };
      }
      deliveryVerification = {
        ...deliveryVerification,
        status: 'pending',
        riderMarkedDeliveredAt: ts,
        requestedAt: deliveryVerification.requestedAt ?? ts,
        confirmationTimeoutMinutes: 15,
        responseDeadlineLabel: '15 mins confirmation window',
      };
      payout = {
        ...payout,
        payoutStatus: 'pending_verification',
      };
      activeException = undefined;
      label = 'Delivery verification requested';
      detail =
        'Rider reached destination. Waiting for customer or provider fallback confirmation before payment capture.';
      break;
    }
    case 'customer_confirmation_timeout_fallback': {
      nextState = 'awaiting_delivery_confirmation';
      deliveryVerification = {
        ...deliveryVerification,
        status: 'pending',
        confirmationTimeoutMinutes: deliveryVerification.confirmationTimeoutMinutes ?? 15,
        fallbackNotifiedCustomerAt: ts,
        fallbackTriggeredAt: ts,
        responseDeadlineLabel: 'Provider fallback active',
      };
      auditTrail = [
        ...auditTrail,
        {
          id: `aud-fb-${Date.now()}`,
          action: 'Customer confirmation timeout · Provider fallback notified',
          actorName: 'Vokko Confirmation Guard',
          actorRole: 'system_timeout',
          reason:
            'Customer confirmation window elapsed; customer notified and provider prompted to confirm goods received.',
          exceptionType: 'delivery_non_response',
          supportTicketRef: makeSupportTicketRef(),
          timestamp: ts,
        },
      ];
      label = 'Provider confirmation fallback active';
      detail =
        'Customer notified before fallback. Waiting for provider to confirm goods received.';
      break;
    }
    case 'rider_reassigned': {
      nextState = 'finding_rider';
      nextRider = null;
      liveLocationSupported = false;
      label = 'Finding a replacement rider';
      detail = 'Previous rider reassigned. Awaiting new rider confirmation.';
      break;
    }
    case 'customer_unavailable': {
      nextState = 'exception_review';
      isError = true;
      const ticketRef = makeSupportTicketRef();
      activeException = {
        type: 'customer_unavailable',
        summary: 'Rider arrived at pickup, but customer was unavailable.',
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      };
      label = 'Customer unavailable at pickup';
      detail = `Rider arrived, customer unavailable. Support ticket ${ticketRef} opened.`;
      break;
    }
    case 'pickup_timeout': {
      nextState = 'exception_review';
      isError = true;
      const ticketRef = makeSupportTicketRef();
      pickupVerification = {
        ...pickupVerification,
        status: 'timed_out',
        riderLockedFromDeparture: true,
      };
      activeException = {
        type: 'pickup_non_response',
        summary:
          'Customer did not respond to pickup verification within timeout window. Escalated to support.',
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      };
      auditTrail = [
        ...auditTrail,
        {
          id: `aud-${Date.now()}`,
          action: 'Pickup verification timeout escalation',
          actorName: 'Vokko Verification Guard',
          actorRole: 'system_timeout',
          reason: 'Verification response window expired.',
          exceptionType: 'pickup_non_response',
          supportTicketRef: ticketRef,
          timestamp: ts,
        },
      ];
      label = 'Pickup verification timed out';
      detail = `Escalated to support (${ticketRef}).`;
      break;
    }
    case 'recipient_refused': {
      nextState = 'exception_review';
      isError = true;
      const ticketRef = makeSupportTicketRef();
      deliveryVerification = {
        ...deliveryVerification,
        status: 'disputed',
        disputeReason: 'Recipient refused delivery at destination.',
      };
      payout = {
        ...payout,
        payoutStatus: 'paused_dispute',
        failureOrPauseReason: 'Recipient refused delivery. Payout paused pending resolution.',
      };
      activeException = {
        type: 'recipient_refused',
        summary: 'Recipient refused delivery. Payout paused and resolution initiated.',
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      };
      label = 'Recipient refused delivery';
      detail = `Payout paused (${ticketRef}).`;
      break;
    }
    case 'recipient_unreachable': {
      nextState = 'exception_review';
      isError = true;
      const ticketRef = makeSupportTicketRef();
      payout = {
        ...payout,
        payoutStatus: 'paused_dispute',
        failureOrPauseReason: 'Recipient could not be reached. Payout held for resolution.',
      };
      activeException = {
        type: 'recipient_unreachable',
        summary: 'Rider could not reach the designated recipient at destination.',
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      };
      label = 'Recipient unreachable';
      detail = `Payout held pending contact resolution (${ticketRef}).`;
      break;
    }
    case 'delivery_timeout': {
      nextState = 'exception_review';
      isError = true;
      const ticketRef = makeSupportTicketRef();
      deliveryVerification = {
        ...deliveryVerification,
        status: 'timed_out',
      };
      payout = {
        ...payout,
        payoutStatus: 'escalated_timeout',
        failureOrPauseReason:
          'Recipient non-response timeout reached. Payout held and escalated to support.',
      };
      activeException = {
        type: 'delivery_non_response',
        summary:
          'Recipient did not confirm delivery within timeout window. Escalated to support before any payout.',
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      };
      auditTrail = [
        ...auditTrail,
        {
          id: `aud-${Date.now()}`,
          action: 'Delivery verification timeout escalation',
          actorName: 'Vokko Payout Guard',
          actorRole: 'system_timeout',
          reason: 'Recipient non-response timeout triggered before payout release.',
          exceptionType: 'delivery_non_response',
          supportTicketRef: ticketRef,
          timestamp: ts,
        },
      ];
      label = 'Delivery confirmation timed out';
      detail = `Payout held and escalated to support (${ticketRef}).`;
      break;
    }
    case 'dispatch_failed': {
      nextState = 'dispatch_failed';
      nextRider = null;
      liveLocationSupported = false;
      isError = true;
      failureReason =
        options?.failureReason?.trim() ||
        'Logistics provider reported dispatch assignment failed.';
      payout = {
        ...payout,
        payoutStatus: 'not_eligible',
        failureOrPauseReason: failureReason,
      };
      activeException = {
        type: 'dispatch_failed_or_cancelled',
        summary: failureReason,
        reportedAt: ts,
        escalatedToSupport: false,
      };
      label = 'Dispatch failed';
      detail = failureReason;
      break;
    }
    case 'dispatch_cancelled': {
      nextState = 'dispatch_cancelled';
      nextRider = null;
      liveLocationSupported = false;
      cancellationReason =
        options?.failureReason?.trim() || 'Dispatch cancelled by logistics provider.';
      payout = {
        ...payout,
        payoutStatus: 'not_eligible',
        failureOrPauseReason: cancellationReason,
      };
      activeException = {
        type: 'dispatch_failed_or_cancelled',
        summary: cancellationReason,
        reportedAt: ts,
        escalatedToSupport: false,
      };
      label = 'Dispatch cancelled';
      detail = cancellationReason;
      break;
    }
  }

  const entry: LogisticsTimelineEntry = {
    id: `evt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    event,
    state: nextState,
    label,
    detail,
    timestamp: ts,
    isError,
  };

  return {
    ok: true,
    leg: {
      ...leg,
      state: nextState,
      lastEvent: event,
      rider: nextRider,
      liveLocationSupported,
      pickupVerification,
      deliveryVerification,
      payout,
      activeException,
      auditTrail,
      failureReason,
      cancellationReason,
      updatedAt: ts,
      timeline: [...leg.timeline, entry],
    },
  };
}

// GET all logistics legs for a booking
app.get('/api/logistics/bookings/:bookingId', (req, res) => {
  const {bookingId} = req.params;
  const legs = serverBookingLegs.get(bookingId) ?? {};
  res.json({
    bookingId,
    realtimeChannel: `logistics:booking:${bookingId}`,
    externalProviderConfigured: Boolean(LOGISTICS_GATEWAY_CONFIG.apiKey),
    payoutProviderConfigured: Boolean(PAYOUT_GATEWAY_CONFIG.apiKey),
    legs,
  });
});

// SSE realtime updates stream
app.get('/api/logistics/bookings/:bookingId/stream', (req, res) => {
  const {bookingId} = req.params;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let set = sseClientsByBooking.get(bookingId);
  if (!set) {
    set = new Set();
    sseClientsByBooking.set(bookingId, set);
  }
  set.add(res);

  res.write(`event: connected\ndata: ${JSON.stringify({bookingId, status: 'subscribed'})}\n\n`);

  req.on('close', () => {
    set?.delete(res);
  });
});

// POST create dispatch with agreed rider fee + verification locks
app.post('/api/logistics/dispatches', (req, res) => {
  const body = req.body as Partial<LogisticsCreateDispatchInput>;
  if (
    !body?.bookingId ||
    !body?.legType ||
    !body?.pickupContact?.name ||
    !body?.pickupContact?.addressLine ||
    !body?.deliveryContact?.name ||
    !body?.deliveryContact?.addressLine
  ) {
    res.status(400).json({
      error: 'Pickup contact, delivery recipient, and addresses are required.',
    });
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  const existing = bookingMap[body.legType];
  if (isLegActive(existing)) {
    res.status(409).json({
      error: `An active dispatch (${existing?.dispatchId}) already exists for this leg.`,
      leg: existing,
    });
    return;
  }

  const agreedRiderFee =
    typeof body.agreedRiderFee === 'number' && body.agreedRiderFee > 0
      ? Math.round(body.agreedRiderFee)
      : 1000;

  const dispatchId = `DSP-${body.legType === 'customer_to_provider' ? 'L1' : 'L2'}-${Math.floor(
    10000 + Math.random() * 89999,
  )}`;
  const input: LogisticsCreateDispatchInput = {
    bookingId: body.bookingId,
    bookingReference: body.bookingReference || body.bookingId.toUpperCase(),
    serviceName: body.serviceName || 'Vokko Service',
    priority: body.priority === 'priority' ? 'priority' : 'standard',
    legType: body.legType,
    scheduledWindowLabel: body.scheduledWindowLabel || 'Scheduled window',
    agreedRiderFee,
    pickupContact: body.pickupContact,
    deliveryContact: body.deliveryContact,
  };

  const mappedPayload = mapBookingToExternalDispatchPayload(input, dispatchId);
  const ts = nowTimeLabel();
  const isReturn = body.legType === 'provider_to_customer';

  const initialLeg: LogisticsDispatchLeg = {
    id: `leg-${body.legType}-${Date.now()}`,
    dispatchId,
    bookingId: input.bookingId,
    bookingReference: input.bookingReference,
    legType: input.legType,
    legTitle: isReturn ? 'Return delivery' : 'Pickup to provider',
    legSubtitle: isReturn ? 'Provider to Customer' : 'Customer to Provider',
    state: 'finding_rider',
    lastEvent: 'dispatch_requested',
    isSimulated: !LOGISTICS_GATEWAY_CONFIG.apiKey,
    scheduledWindowLabel: input.scheduledWindowLabel,
    pickupContact: input.pickupContact,
    deliveryContact: input.deliveryContact,
    rider: null,
    liveLocationSupported: false,
    pickupCoords: coordsForArea(input.pickupContact.area),
    destinationCoords: coordsForArea(input.deliveryContact.area),
    pickupVerification: {
      status: 'not_requested',
      riderLockedFromDeparture: true,
    },
    deliveryVerification: {
      status: 'not_requested',
      confirmationTimeoutMinutes: 15,
    },
    payout: {
      agreedRiderFee,
      currency: 'NGN',
      payoutStatus: 'not_eligible',
      payoutProvider: PAYOUT_GATEWAY_CONFIG.apiKey
        ? 'Configured Payout Gateway'
        : 'Escrow Payout Gateway (Simulated)',
    },
    auditTrail: [],
    timeline: [
      {
        id: `evt-req-${Date.now()}`,
        event: 'dispatch_requested',
        state: 'finding_rider',
        label: 'Finding a rider',
        detail: `Dispatch created with agreed rider fee ₦${agreedRiderFee}.`,
        timestamp: ts,
      },
    ],
    createdAt: ts,
    updatedAt: ts,
    mappedPayloadSummary: mappedPayload,
  };

  bookingMap[body.legType] = initialLeg;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, initialLeg);

  res.status(201).json({leg: initialLeg});
});

// POST external logistics API event (enforces pickup verification lock & never self-releases payout)
app.post('/api/logistics/dispatches/:dispatchId/events', (req, res) => {
  const {dispatchId} = req.params;
  const body = req.body as Partial<LogisticsSimulateEventInput> & {
    legSnapshot?: LogisticsDispatchLeg;
  };

  if (!body?.bookingId || !body?.legType || !body?.event) {
    res.status(400).json({error: 'bookingId, legType, and event are required.'});
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  let leg = bookingMap[body.legType];
  if (!leg && body.legSnapshot) {
    leg = body.legSnapshot;
  }
  if (!leg || leg.dispatchId !== dispatchId) {
    res.status(404).json({error: 'Dispatch not found.'});
    return;
  }

  const result = applyLogisticsApiEvent(leg, body.event, {
    liveLocationSupported: body.liveLocationSupported,
    distanceFromPickupKm: body.distanceFromPickupKm,
    failureReason: body.failureReason,
  });

  if (!result.ok) {
    res.status(result.status).json({error: result.error, leg});
    return;
  }

  bookingMap[body.legType] = result.leg;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, result.leg);

  res.json({leg: result.leg});
});

// POST Customer Pickup Verification (Authoritative backend transition)
app.post('/api/logistics/dispatches/:dispatchId/verify-pickup', (req, res) => {
  const {dispatchId} = req.params;
  const body = req.body as Partial<VerifyPickupRequest> & {legSnapshot?: LogisticsDispatchLeg};

  if (!body?.bookingId || !body?.legType || typeof body.confirmed !== 'boolean') {
    res.status(400).json({error: 'bookingId, legType, and confirmed boolean are required.'});
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  const leg = bookingMap[body.legType] ?? body.legSnapshot;
  if (!leg || leg.dispatchId !== dispatchId) {
    res.status(404).json({error: 'Dispatch not found.'});
    return;
  }

  if (!leg.rider) {
    res.status(409).json({error: 'Cannot verify pickup before a rider is assigned.'});
    return;
  }

  const ts = nowTimeLabel();
  const actorName = body.actorName?.trim() || leg.pickupContact.name;
  let updated: LogisticsDispatchLeg;

  if (body.confirmed) {
    updated = {
      ...leg,
      state: 'items_collected',
      pickupVerification: {
        ...leg.pickupVerification,
        status: 'verified',
        confirmedAt: ts,
        confirmedByName: actorName,
        confirmedByRole: 'customer',
        riderLockedFromDeparture: false,
      },
      activeException: undefined,
      updatedAt: ts,
      timeline: [
        ...leg.timeline,
        {
          id: `evt-pk-ok-${Date.now()}`,
          event: 'customer_pickup_verified',
          state: 'items_collected',
          label: 'Pickup confirmed by customer',
          detail: `${actorName} verified items were collected by ${leg.rider.name}.`,
          timestamp: ts,
        },
      ],
    };
  } else {
    const ticketRef = makeSupportTicketRef();
    const reason =
      body.disputeReason?.trim() || 'Customer reported items were not picked up.';
    updated = {
      ...leg,
      state: 'exception_review',
      pickupVerification: {
        ...leg.pickupVerification,
        status: 'disputed',
        disputeReason: reason,
        riderLockedFromDeparture: true,
      },
      activeException: {
        type: 'pickup_not_happened',
        summary: reason,
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      },
      updatedAt: ts,
      timeline: [
        ...leg.timeline,
        {
          id: `evt-pk-no-${Date.now()}`,
          event: 'customer_pickup_disputed',
          state: 'exception_review',
          label: 'Pickup not confirmed · Dispute opened',
          detail: `${reason} Rider departure blocked (${ticketRef}).`,
          timestamp: ts,
          isError: true,
        },
      ],
    };
  }

  bookingMap[body.legType] = updated;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, updated);

  res.json({leg: updated});
});

// POST Recipient / Authorized Customer Delivery Verification (Controls Payout Eligibility)
app.post('/api/logistics/dispatches/:dispatchId/verify-delivery', (req, res) => {
  const {dispatchId} = req.params;
  const body = req.body as Partial<VerifyDeliveryRequest> & {
    legSnapshot?: LogisticsDispatchLeg;
  };

  if (
    !body?.bookingId ||
    !body?.legType ||
    typeof body.confirmed !== 'boolean' ||
    !body?.actorRole
  ) {
    res.status(400).json({
      error: 'bookingId, legType, actorRole, and confirmed boolean are required.',
    });
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  const leg = bookingMap[body.legType] ?? body.legSnapshot;
  if (!leg || leg.dispatchId !== dispatchId) {
    res.status(404).json({error: 'Dispatch not found.'});
    return;
  }

  if (!isPickupVerified(leg)) {
    res.status(409).json({
      error: 'Delivery cannot be verified before pickup is verified.',
    });
    return;
  }

  const ts = nowTimeLabel();
  const actorName = body.actorName?.trim() || leg.deliveryContact.name;
  const isReturn = leg.legType === 'provider_to_customer';
  let updated: LogisticsDispatchLeg;

  if (body.confirmed) {
    const deliveryRef = makeDeliveryRef();
    const podRef = body.proofOfDeliveryRef?.trim() || `POD-${deliveryRef.slice(4)}`;
    const completedState: CustomerLogisticsState = isReturn
      ? 'items_delivered_to_recipient'
      : 'items_delivered_to_provider';

    updated = {
      ...leg,
      state: completedState,
      deliveryVerification: {
        ...leg.deliveryVerification,
        status: 'verified',
        confirmedAt: ts,
        confirmedByName: actorName,
        confirmedByRole: body.actorRole,
        deliveryReference: deliveryRef,
        proofOfDeliveryRef: podRef,
      },
      payout: {
        ...leg.payout,
        payoutStatus:
          leg.payout.payoutStatus === 'released' ? 'released' : 'eligible',
        eligibleAt: leg.payout.eligibleAt ?? ts,
        failureOrPauseReason: undefined,
      },
      activeException: undefined,
      updatedAt: ts,
      timeline: [
        ...leg.timeline,
        {
          id: `evt-dlv-ok-${Date.now()}`,
          event: 'recipient_delivery_verified',
          state: completedState,
          label: 'Delivery confirmed',
          detail: `Verified by ${actorName} (${body.actorRole}) · Ref ${deliveryRef}. Rider payout eligible.`,
          timestamp: ts,
        },
      ],
    };
  } else {
    const ticketRef = makeSupportTicketRef();
    const reason =
      body.disputeReason?.trim() || 'Recipient reported items were not received.';
    updated = {
      ...leg,
      state: 'exception_review',
      deliveryVerification: {
        ...leg.deliveryVerification,
        status: 'disputed',
        disputeReason: reason,
      },
      payout: {
        ...leg.payout,
        payoutStatus: 'paused_dispute',
        failureOrPauseReason: `${reason} Payout paused pending resolution (${ticketRef}).`,
      },
      activeException: {
        type: 'delivery_disputed',
        summary: reason,
        reportedAt: ts,
        escalatedToSupport: true,
        supportTicketRef: ticketRef,
      },
      updatedAt: ts,
      timeline: [
        ...leg.timeline,
        {
          id: `evt-dlv-no-${Date.now()}`,
          event: 'recipient_delivery_disputed',
          state: 'exception_review',
          label: 'Delivery disputed · Payout paused',
          detail: `${reason} Escalated to support (${ticketRef}).`,
          timestamp: ts,
          isError: true,
        },
      ],
    };
  }

  bookingMap[body.legType] = updated;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, updated);

  res.json({leg: updated});
});

// POST Backend Payout Release (NEVER callable before delivery verification)
app.post('/api/logistics/dispatches/:dispatchId/release-payout', (req, res) => {
  const {dispatchId} = req.params;
  const body = req.body as {
    bookingId?: string;
    legType?: LogisticsLegType;
    legSnapshot?: LogisticsDispatchLeg;
  };

  if (!body?.bookingId || !body?.legType) {
    res.status(400).json({error: 'bookingId and legType are required.'});
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  const leg = bookingMap[body.legType] ?? body.legSnapshot;
  if (!leg || leg.dispatchId !== dispatchId) {
    res.status(404).json({error: 'Dispatch not found.'});
    return;
  }

  if (!isDeliveryVerified(leg)) {
    res.status(403).json({
      error:
        'No verified delivery, no rider payout. Delivery must be verified by the recipient or authorized support override before payment can be released.',
      leg,
    });
    return;
  }

  if (leg.payout.payoutStatus === 'released') {
    res.status(409).json({
      error: `Payout already released (${leg.payout.transactionReference}).`,
      leg,
    });
    return;
  }

  if (
    leg.payout.payoutStatus === 'paused_dispute' ||
    leg.payout.payoutStatus === 'escalated_timeout'
  ) {
    res.status(409).json({
      error:
        'Payout is currently paused due to an active dispute or timeout escalation. Resolve via support first.',
      leg,
    });
    return;
  }

  const ts = nowTimeLabel();
  const txRef = makePayoutRef();
  const updated: LogisticsDispatchLeg = {
    ...leg,
    payout: {
      ...leg.payout,
      payoutStatus: 'released',
      processedAt: ts,
      transactionReference: txRef,
      failureOrPauseReason: undefined,
    },
    updatedAt: ts,
    timeline: [
      ...leg.timeline,
      {
        id: `evt-pay-${Date.now()}`,
        event: 'payout_released',
        state: leg.state,
        label: 'Rider payout released',
        detail: `₦${leg.payout.agreedRiderFee} confirmed by payout provider · Ref ${txRef}.`,
        timestamp: ts,
      },
    ],
  };

  bookingMap[body.legType] = updated;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, updated);

  res.json({leg: updated});
});

// POST Authorized Support Override with Mandatory Audit Record (Never silent)
app.post('/api/logistics/dispatches/:dispatchId/support-override', (req, res) => {
  const {dispatchId} = req.params;
  const body = req.body as Partial<SupportOverrideRequest> & {
    legSnapshot?: LogisticsDispatchLeg;
  };

  if (PAYOUT_GATEWAY_CONFIG.supportOverrideKey) {
    const providedKey = req.header('x-support-override-key') || '';
    if (providedKey !== PAYOUT_GATEWAY_CONFIG.supportOverrideKey) {
      res.status(403).json({error: 'Unauthorized support override credentials.'});
      return;
    }
  }

  if (
    !body?.bookingId ||
    !body?.legType ||
    !body?.overrideType ||
    !body?.agentName?.trim() ||
    !body?.reason?.trim() ||
    body.reason.trim().length < 8
  ) {
    res.status(400).json({
      error:
        'Support agent name, override type, and a detailed reason (at least 8 characters) are required for the audit log.',
    });
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  const leg = bookingMap[body.legType] ?? body.legSnapshot;
  if (!leg || leg.dispatchId !== dispatchId) {
    res.status(404).json({error: 'Dispatch not found.'});
    return;
  }

  const ts = nowTimeLabel();
  const ticketRef = leg.activeException?.supportTicketRef || makeSupportTicketRef();
  const exceptionType: LogisticsExceptionType =
    leg.activeException?.type ??
    (body.overrideType === 'pickup_override' ? 'pickup_non_response' : 'delivery_non_response');

  const auditRecord: SupportAuditRecord = {
    id: `aud-${Date.now()}`,
    action: body.overrideType,
    actorName: body.agentName.trim(),
    actorRole: 'support_agent',
    reason: body.reason.trim(),
    exceptionType,
    supportTicketRef: ticketRef,
    timestamp: ts,
  };

  let updated: LogisticsDispatchLeg = {
    ...leg,
    auditTrail: [...leg.auditTrail, auditRecord],
    activeException: undefined,
    updatedAt: ts,
  };

  if (body.overrideType === 'pickup_override') {
    updated = {
      ...updated,
      state: 'items_collected',
      pickupVerification: {
        ...updated.pickupVerification,
        status: 'support_override',
        confirmedAt: ts,
        confirmedByName: body.agentName.trim(),
        confirmedByRole: 'support',
        riderLockedFromDeparture: false,
      },
      timeline: [
        ...updated.timeline,
        {
          id: `evt-ovr-${Date.now()}`,
          event: 'support_override',
          state: 'items_collected',
          label: `Support pickup override (${ticketRef})`,
          detail: `${body.agentName.trim()}: ${body.reason.trim()}`,
          timestamp: ts,
        },
      ],
    };
  } else {
    const isReturn = leg.legType === 'provider_to_customer';
    const completedState: CustomerLogisticsState = isReturn
      ? 'items_delivered_to_recipient'
      : 'items_delivered_to_provider';
    const deliveryRef = updated.deliveryVerification.deliveryReference || makeDeliveryRef();
    updated = {
      ...updated,
      state: completedState,
      deliveryVerification: {
        ...updated.deliveryVerification,
        status: 'support_override',
        confirmedAt: ts,
        confirmedByName: body.agentName.trim(),
        confirmedByRole: 'support',
        deliveryReference: deliveryRef,
      },
      payout: {
        ...updated.payout,
        payoutStatus:
          updated.payout.payoutStatus === 'released' ? 'released' : 'eligible',
        eligibleAt: ts,
        failureOrPauseReason: undefined,
      },
      timeline: [
        ...updated.timeline,
        {
          id: `evt-ovr-${Date.now()}`,
          event: 'support_override',
          state: completedState,
          label: `Support delivery override (${ticketRef})`,
          detail: `${body.agentName.trim()}: ${body.reason.trim()}. Payout unlocked for verification.`,
          timestamp: ts,
        },
      ],
    };
  }

  bookingMap[body.legType] = updated;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, updated);

  res.json({leg: updated, auditRecord});
});

// GET provider incoming deliveries for simple Provider Receiving Experience
app.get('/api/logistics/provider/incoming', (_req, res) => {
  const deliveries: LogisticsDispatchLeg[] = [];
  for (const map of serverBookingLegs.values()) {
    if (map.customer_to_provider) {
      deliveries.push(map.customer_to_provider);
    }
    if (map.provider_to_customer) {
      deliveries.push(map.provider_to_customer);
    }
  }
  res.json({deliveries});
});

// POST Backend Provider Matching Engine (evaluates eligibility, distance, budget fit, availability, rating)
app.post('/api/matching/providers', (req, res) => {
  const body = req.body as {
    serviceId?: string;
    area?: string;
    budgetAmount?: number;
    preselectedProviderId?: string;
    providers?: {
      id: string;
      serviceIds: string[];
      operatingAreas: string[];
      distanceByArea: Record<string, number>;
      rating: number;
      reviewCount: number;
      availability: string;
    }[];
  };

  const candidates = body.providers ?? [];
  const serviceId = body.serviceId ?? 'standard-home-clean';
  const area = body.area ?? 'Victoria Island';
  const budget = Math.max(5000, body.budgetAmount ?? 15000);

  const scored = candidates
    .filter((p) =>
      body.preselectedProviderId
        ? p.id === body.preselectedProviderId
        : p.serviceIds.includes(serviceId),
    )
    .map((p, idx) => {
      const distanceKm = p.distanceByArea?.[area] ?? 4.8 + idx * 0.6;
      const inArea = p.operatingAreas?.includes(area) ?? false;
      const priceDelta = idx === 0 ? 0 : idx === 1 ? 1500 : -1000;
      const quotedPrice = Math.max(5000, budget + priceDelta);
      const budgetRatio = quotedPrice / budget;
      // Internal ranking score (never exposed to customer UI)
      const budgetScore =
        budgetRatio <= 1 ? 40 : budgetRatio <= 1.18 ? 30 : Math.max(5, 25 - (budgetRatio - 1) * 40);
      const distanceScore = Math.max(0, 25 - distanceKm * 3) + (inArea ? 8 : 0);
      const ratingScore = p.rating * 5 + Math.min(10, p.reviewCount / 15);
      const availabilityScore = p.availability?.toLowerCase().includes('today') ? 10 : 6;
      const internalRank = budgetScore + distanceScore + ratingScore + availabilityScore;
      return {
        providerId: p.id,
        quotedPrice,
        distanceKm: Number(distanceKm.toFixed(1)),
        availability: p.availability || 'Available today',
        internalRank,
      };
    })
    .sort((a, b) => b.internalRank - a.internalRank)
    .slice(0, 4)
    .map(({providerId, quotedPrice, distanceKm, availability}) => ({
      providerId,
      quotedPrice,
      distanceKm,
      availability,
    }));

  res.json({
    matchedProviders: scored,
  });
});

// GET Wallet Balance, Active Reservations, Settlements & Transactions
app.get('/api/wallet', (_req, res) => {
  res.json({
    availableBalance: serverWallet.availableBalance,
    reservedBalance: serverWallet.reservedBalance,
    reservations: Array.from(serverWallet.reservations.values()),
    settlements: Array.from(serverWallet.settlements.values()),
    transactions: serverWallet.transactions,
  });
});

// POST Top up Wallet
app.post('/api/wallet/topup', (req, res) => {
  const body = req.body as {amount?: number; methodLabel?: string};
  const amount = typeof body?.amount === 'number' ? Math.round(body.amount) : 0;
  if (amount < 500) {
    res.status(400).json({error: 'Minimum wallet top-up amount is ₦500.'});
    return;
  }

  const ts = nowTimeLabel();
  const ref = `TOP-${Math.floor(10000 + Math.random() * 89999)}-VK`;
  serverWallet.availableBalance += amount;

  const txn: ServerWalletTransaction = {
    id: `txn-top-${Date.now()}`,
    reference: ref,
    bookingId: '',
    bookingReference: 'WALLET-FUND',
    description: 'Wallet top-up',
    amount,
    dateLabel: `Today · ${ts}`,
    methodLabel: body.methodLabel?.trim() || 'Vokko Wallet Top-up',
    type: 'wallet_topup',
    walletEntryId: `WLT-${Date.now()}`,
    status: 'successful',
  };
  serverWallet.transactions.unshift(txn);

  res.json({
    availableBalance: serverWallet.availableBalance,
    reservedBalance: serverWallet.reservedBalance,
    transaction: txn,
  });
});

// POST Reserve Wallet Funds for an Active Order (Does NOT permanently deduct until delivery verified)
app.post('/api/wallet/reserve', (req, res) => {
  const body = req.body as {
    bookingId?: string;
    bookingReference?: string;
    amount?: number;
    description?: string;
  };
  if (!body?.bookingId || typeof body.amount !== 'number' || body.amount <= 0) {
    res.status(400).json({error: 'Valid bookingId and amount are required.'});
    return;
  }

  const existing = serverWallet.reservations.get(body.bookingId);
  if (existing && (existing.status === 'reserved' || existing.status === 'captured')) {
    res.json({
      reservation: existing,
      availableBalance: serverWallet.availableBalance,
      reservedBalance: serverWallet.reservedBalance,
    });
    return;
  }

  const amount = Math.round(body.amount);
  if (serverWallet.availableBalance < amount) {
    res.status(402).json({
      error: 'Insufficient wallet balance',
      availableBalance: serverWallet.availableBalance,
      requiredAmount: amount,
      shortfall: amount - serverWallet.availableBalance,
    });
    return;
  }

  const ts = nowTimeLabel();
  const ref = `RES-${Math.floor(10000 + Math.random() * 89999)}-VK`;
  serverWallet.availableBalance -= amount;
  serverWallet.reservedBalance += amount;

  const reservation: ServerWalletReservation = {
    id: `wres-${Date.now()}`,
    bookingId: body.bookingId,
    bookingReference: body.bookingReference || body.bookingId.toUpperCase(),
    amount,
    status: 'reserved',
    transactionRef: ref,
    createdAt: ts,
    updatedAt: ts,
  };
  serverWallet.reservations.set(body.bookingId, reservation);

  const txn: ServerWalletTransaction = {
    id: `txn-res-${Date.now()}`,
    reference: ref,
    bookingId: body.bookingId,
    bookingReference: reservation.bookingReference,
    description: body.description || `Wallet hold for ${reservation.bookingReference}`,
    amount,
    dateLabel: `Today · ${ts}`,
    methodLabel: 'Vokko Wallet (Reserved)',
    type: 'wallet_reservation',
    walletEntryId: reservation.id,
    status: 'reserved',
  };
  serverWallet.transactions.unshift(txn);

  res.status(201).json({
    reservation,
    availableBalance: serverWallet.availableBalance,
    reservedBalance: serverWallet.reservedBalance,
    transaction: txn,
  });
});

// POST Idempotent Order Capture & Separate Provider/Rider Settlements (Only after delivery confirmation)
app.post('/api/wallet/capture', (req, res) => {
  const body = req.body as {
    bookingId?: string;
    bookingReference?: string;
    agreedPrice?: number;
    riderFee?: number;
    platformFee?: number;
    confirmedByRole?: 'customer' | 'designated_recipient' | 'provider' | 'support';
  };
  if (!body?.bookingId) {
    res.status(400).json({error: 'bookingId is required.'});
    return;
  }

  const existing = serverWallet.reservations.get(body.bookingId);
  const existingSettlement = serverWallet.settlements.get(body.bookingId);

  // Idempotent guard: never capture twice if both customer and provider confirm
  if (existing?.status === 'captured') {
    res.json({
      idempotentHit: true,
      reservation: existing,
      settlement: existingSettlement,
      availableBalance: serverWallet.availableBalance,
      reservedBalance: serverWallet.reservedBalance,
    });
    return;
  }

  const bookingLegs = serverBookingLegs.get(body.bookingId);
  const leg1 = bookingLegs?.customer_to_provider;
  const leg2 = bookingLegs?.provider_to_customer;
  const anyLegDisputed =
    leg1?.deliveryVerification.status === 'disputed' ||
    leg2?.deliveryVerification.status === 'disputed';
  if (anyLegDisputed) {
    res.status(409).json({
      error: 'Delivery is disputed. Payment capture is paused pending resolution.',
    });
    return;
  }

  const captureAmount = existing?.amount ?? Math.round((body.agreedPrice ?? 0) + (body.riderFee ?? 0) + (body.platformFee ?? 0));
  const ts = nowTimeLabel();
  const capRef = `CAP-${Math.floor(10000 + Math.random() * 89999)}-VK`;

  if (existing && existing.status === 'reserved') {
    serverWallet.reservedBalance = Math.max(0, serverWallet.reservedBalance - existing.amount);
    existing.status = 'captured';
    existing.captureTransactionRef = capRef;
    existing.updatedAt = ts;
    serverWallet.reservations.set(body.bookingId, existing);
  }

  const agreedServicePrice = Math.round(body.agreedPrice ?? Math.max(0, captureAmount - (body.riderFee ?? 0) - (body.platformFee ?? 0)));
  const riderLogisticsSettlement = Math.round(body.riderFee ?? 0);
  const platformCommission = Math.round(agreedServicePrice * 0.1) + Math.round(body.platformFee ?? 0);
  const providerSettlement = Math.max(0, agreedServicePrice - Math.round(agreedServicePrice * 0.1));

  const settlement: ServerSettlementRecord = {
    id: `stl-${Date.now()}`,
    bookingId: body.bookingId,
    bookingReference: body.bookingReference || existing?.bookingReference || body.bookingId.toUpperCase(),
    grossAmount: captureAmount,
    platformCommission,
    providerSettlement,
    riderLogisticsSettlement,
    status: 'settled',
    transactionRef: capRef,
    settledAt: ts,
  };
  serverWallet.settlements.set(body.bookingId, settlement);

  const txn: ServerWalletTransaction = {
    id: `txn-cap-${Date.now()}`,
    reference: capRef,
    bookingId: body.bookingId,
    bookingReference: settlement.bookingReference,
    description: `Order captured (${body.confirmedByRole ?? 'customer'} confirmed)`,
    amount: captureAmount,
    dateLabel: `Today · ${ts}`,
    methodLabel: 'Vokko Wallet (Captured)',
    type: 'order_capture',
    walletEntryId: existing?.id ?? settlement.id,
    status: 'captured',
  };
  serverWallet.transactions.unshift(txn);

  res.json({
    idempotentHit: false,
    reservation: existing,
    settlement,
    availableBalance: serverWallet.availableBalance,
    reservedBalance: serverWallet.reservedBalance,
    transaction: txn,
  });
});

// POST Release Wallet Reservation on Eligible Cancellation
app.post('/api/wallet/release', (req, res) => {
  const body = req.body as {bookingId?: string; reason?: string};
  if (!body?.bookingId) {
    res.status(400).json({error: 'bookingId is required.'});
    return;
  }

  const existing = serverWallet.reservations.get(body.bookingId);
  if (!existing || existing.status !== 'reserved') {
    res.json({
      released: false,
      availableBalance: serverWallet.availableBalance,
      reservedBalance: serverWallet.reservedBalance,
    });
    return;
  }

  const ts = nowTimeLabel();
  const relRef = `REL-${Math.floor(10000 + Math.random() * 89999)}-VK`;
  serverWallet.reservedBalance = Math.max(0, serverWallet.reservedBalance - existing.amount);
  serverWallet.availableBalance += existing.amount;
  existing.status = 'released';
  existing.updatedAt = ts;
  serverWallet.reservations.set(body.bookingId, existing);

  const txn: ServerWalletTransaction = {
    id: `txn-rel-${Date.now()}`,
    reference: relRef,
    bookingId: body.bookingId,
    bookingReference: existing.bookingReference,
    description: body.reason || `Reservation released for ${existing.bookingReference}`,
    amount: existing.amount,
    dateLabel: `Today · ${ts}`,
    methodLabel: 'Vokko Wallet (Released)',
    type: 'reservation_release',
    walletEntryId: existing.id,
    status: 'released',
  };
  serverWallet.transactions.unshift(txn);

  res.json({
    released: true,
    reservation: existing,
    availableBalance: serverWallet.availableBalance,
    reservedBalance: serverWallet.reservedBalance,
    transaction: txn,
  });
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
