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
  LogisticsLegType,
  LogisticsSimulateEventInput,
  LogisticsTimelineEntry,
} from './app/core/logistics.models';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({limit: '1mb'}));

// Server-only external logistics gateway config (never exposed to browser)
const LOGISTICS_GATEWAY_CONFIG = {
  apiUrl: process.env['LOGISTICS_API_URL'] || '',
  apiKey: process.env['LOGISTICS_API_KEY'] || '',
  webhookSecret: process.env['LOGISTICS_WEBHOOK_SECRET'] || '',
};

const ACTIVE_TERMINAL_STATES: ReadonlySet<CustomerLogisticsState> = new Set([
  'items_delivered_to_provider',
  'items_delivered_to_recipient',
  'dispatch_failed',
  'dispatch_cancelled',
]);

// Server-side dispatch registry (authoritative during server lifetime; simulated adapter in frontend phase)
const serverBookingLegs = new Map<string, Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>>();
const sseClientsByBooking = new Map<string, Set<Response>>();

const SIMULATED_RIDERS: AssignedRiderInfo[] = [
  {
    riderId: 'rdr-kwik-408',
    name: 'Chinedu Okafor',
    vehicleType: 'Dispatch Motorbike',
    vehicleRegistration: 'LND-418-QA',
    etaLabel: '14 mins',
    contactSupported: true,
    contactAuthorized: true,
    contactPhone: '+234 809 551 2409',
  },
  {
    riderId: 'rdr-kwik-719',
    name: 'Sadiq Abdullahi',
    vehicleType: 'Compact Delivery Van',
    vehicleRegistration: 'EKY-204-XP',
    etaLabel: '11 mins',
    contactSupported: true,
    contactAuthorized: false,
  },
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-NG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isLegActive(leg?: LogisticsDispatchLeg): boolean {
  if (!leg || !leg.dispatchId) {
    return false;
  }
  return !ACTIVE_TERMINAL_STATES.has(leg.state);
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

function applyDispatchEventToLeg(
  leg: LogisticsDispatchLeg,
  event: LogisticsDispatchEventType,
  options?: {liveLocationSupported?: boolean; failureReason?: string},
): LogisticsDispatchLeg {
  const ts = nowTimeLabel();
  const isReturn = leg.legType === 'provider_to_customer';
  let nextState: CustomerLogisticsState = leg.state;
  let nextRider: AssignedRiderInfo | null = leg.rider;
  let liveLocationSupported = leg.liveLocationSupported;
  let trackingArea = leg.trackingArea;
  let etaLabel = leg.etaLabel;
  let label = '';
  let detail = '';
  let isError = false;
  let failureReason = leg.failureReason;
  let cancellationReason = leg.cancellationReason;

  switch (event) {
    case 'dispatch_requested': {
      nextState = 'finding_rider';
      nextRider = null;
      liveLocationSupported = false;
      trackingArea = undefined;
      etaLabel = undefined;
      label = 'Finding a rider';
      detail = 'Dispatch requested with logistics partner. Awaiting rider confirmation.';
      break;
    }
    case 'rider_assigned': {
      const candidate =
        nextRider && nextRider.riderId === SIMULATED_RIDERS[0].riderId
          ? SIMULATED_RIDERS[1]
          : SIMULATED_RIDERS[0];
      nextState = 'rider_assigned';
      nextRider = {...candidate};
      liveLocationSupported = false;
      trackingArea = undefined;
      etaLabel = candidate.etaLabel;
      label = 'Rider assigned';
      detail = `${candidate.name} (${candidate.vehicleType}) assigned by logistics provider.`;
      break;
    }
    case 'rider_accepted': {
      if (!nextRider) {
        nextRider = {...SIMULATED_RIDERS[0]};
      }
      nextState = 'rider_assigned';
      etaLabel = nextRider.etaLabel ?? '12 mins';
      label = 'Rider accepted dispatch';
      detail = `${nextRider.name} accepted the job and is preparing to depart for pickup.`;
      break;
    }
    case 'rider_heading_to_pickup': {
      if (!nextRider) {
        nextRider = {...SIMULATED_RIDERS[0]};
      }
      nextState = 'rider_on_the_way';
      etaLabel = '9 mins to pickup';
      liveLocationSupported = options?.liveLocationSupported ?? true;
      trackingArea = liveLocationSupported
        ? {
            supported: true,
            corridorLabel: `${leg.pickupContact.area} dispatch corridor`,
            statusSummary: `${nextRider.name} is en route to ${leg.pickupContact.name} (${leg.pickupContact.area}).`,
            progressPercent: 32,
            updatedAt: ts,
          }
        : undefined;
      label = 'Rider on the way';
      detail = `${nextRider.name} is heading to pickup at ${leg.pickupContact.addressLine}.`;
      break;
    }
    case 'rider_arrived': {
      if (!nextRider) {
        nextRider = {...SIMULATED_RIDERS[0]};
      }
      nextState = 'rider_arrived';
      etaLabel = 'Arrived at pickup';
      liveLocationSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
      trackingArea = liveLocationSupported
        ? {
            supported: true,
            corridorLabel: `${leg.pickupContact.area} pickup point`,
            statusSummary: `${nextRider.name} has arrived at ${leg.pickupContact.addressLine}.`,
            progressPercent: 52,
            updatedAt: ts,
          }
        : undefined;
      label = 'Rider arrived';
      detail = `${nextRider.name} arrived at ${leg.pickupContact.area} to meet ${leg.pickupContact.name}.`;
      break;
    }
    case 'pickup_confirmed': {
      nextState = 'items_collected';
      etaLabel = '18 mins to drop-off';
      liveLocationSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
      trackingArea = liveLocationSupported
        ? {
            supported: true,
            corridorLabel: `${leg.pickupContact.area} → ${leg.deliveryContact.area}`,
            statusSummary: `Items collected from ${leg.pickupContact.name}. Handover verified.`,
            progressPercent: 68,
            updatedAt: ts,
          }
        : undefined;
      label = 'Items collected';
      detail = `Pickup confirmed from ${leg.pickupContact.name}. Heading to ${leg.deliveryContact.name}.`;
      break;
    }
    case 'in_transit': {
      nextState = 'items_in_transit';
      etaLabel = '8 mins to drop-off';
      liveLocationSupported = options?.liveLocationSupported ?? true;
      trackingArea = liveLocationSupported
        ? {
            supported: true,
            corridorLabel: `Approaching ${leg.deliveryContact.area}`,
            statusSummary: `Items in transit to ${leg.deliveryContact.name} (${leg.deliveryContact.addressLine}).`,
            progressPercent: 86,
            updatedAt: ts,
          }
        : undefined;
      label = 'Items in transit';
      detail = `On the way to ${leg.deliveryContact.name} at ${leg.deliveryContact.addressLine}.`;
      break;
    }
    case 'delivered': {
      nextState = isReturn ? 'items_delivered_to_recipient' : 'items_delivered_to_provider';
      etaLabel = 'Delivered';
      liveLocationSupported = false;
      trackingArea = undefined;
      label = isReturn ? 'Items delivered to recipient' : 'Items delivered to provider';
      detail = isReturn
        ? `Handed over safely to ${leg.deliveryContact.name} at ${leg.deliveryContact.addressLine}.`
        : `Received by ${leg.deliveryContact.name} at ${leg.deliveryContact.addressLine}.`;
      break;
    }
    case 'rider_reassigned': {
      nextState = 'finding_rider';
      nextRider = null;
      liveLocationSupported = false;
      trackingArea = undefined;
      etaLabel = undefined;
      label = 'Rider reassigned · Finding a rider';
      detail =
        'Previous rider could not continue. Logistics partner is confirming a replacement rider.';
      break;
    }
    case 'dispatch_failed': {
      nextState = 'dispatch_failed';
      nextRider = null;
      liveLocationSupported = false;
      trackingArea = undefined;
      etaLabel = undefined;
      failureReason =
        options?.failureReason?.trim() ||
        'No available dispatch riders confirmed pickup within the dispatch window.';
      isError = true;
      label = 'Dispatch failed';
      detail = failureReason;
      break;
    }
    case 'dispatch_cancelled': {
      nextState = 'dispatch_cancelled';
      nextRider = null;
      liveLocationSupported = false;
      trackingArea = undefined;
      etaLabel = undefined;
      cancellationReason =
        options?.failureReason?.trim() || 'Dispatch cancelled prior to handover.';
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
    ...leg,
    state: nextState,
    lastEvent: event,
    rider: nextRider,
    etaLabel,
    liveLocationSupported,
    trackingArea,
    failureReason,
    cancellationReason,
    updatedAt: ts,
    timeline: [...leg.timeline, entry],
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
    legs,
  });
});

// SSE realtime updates stream (ready for Supabase Realtime / webhook fanout)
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

// POST create dispatch for a booking leg (enforces duplicate guard + strict contact validation)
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
      error: 'Both pickup contact/address and delivery recipient/address are required to request dispatch.',
    });
    return;
  }

  const bookingMap = serverBookingLegs.get(body.bookingId) ?? {};
  const existing = bookingMap[body.legType];
  if (isLegActive(existing)) {
    res.status(409).json({
      error: `An active dispatch (${existing?.dispatchId}) already exists for this logistics leg.`,
      leg: existing,
    });
    return;
  }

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
    legTitle: isReturn ? 'Leg 2 · Return delivery' : 'Leg 1 · Pickup to provider',
    legSubtitle: isReturn ? 'Provider to Customer' : 'Customer to Provider',
    state: 'finding_rider',
    lastEvent: 'dispatch_requested',
    isSimulated: !LOGISTICS_GATEWAY_CONFIG.apiKey,
    scheduledWindowLabel: input.scheduledWindowLabel,
    pickupContact: input.pickupContact,
    deliveryContact: input.deliveryContact,
    rider: null,
    liveLocationSupported: false,
    timeline: [
      {
        id: `evt-req-${Date.now()}`,
        event: 'dispatch_requested',
        state: 'finding_rider',
        label: 'Dispatch requested · Finding a rider',
        detail: `Submitted pickup (${input.pickupContact.name}) and delivery (${input.deliveryContact.name}) contacts. Awaiting rider assignment.`,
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

// POST simulate or process dispatch status update webhook event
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
    res.status(404).json({error: 'Dispatch leg not found on server.'});
    return;
  }

  const updated = applyDispatchEventToLeg(leg, body.event, {
    liveLocationSupported: body.liveLocationSupported,
    failureReason: body.failureReason,
  });

  bookingMap[body.legType] = updated;
  serverBookingLegs.set(body.bookingId, bookingMap);
  broadcastBookingUpdate(body.bookingId, updated);

  res.json({leg: updated});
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

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
