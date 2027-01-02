// Exact TypeScript request, success response, and failure schemas
// derived from /public/assets/aistudio/API_CONTRACT_a6c73914.md
// Scope: Customer endpoints ONLY (wallet & logistics endpoints intentionally excluded).

export type UserRole = 'customer' | 'individual_provider' | 'company_provider' | 'admin';

export type ServiceOperation =
  | 'standard'
  | 'wash'
  | 'iron'
  | 'wash_and_iron'
  | 'dry_clean'
  | 'starch_and_press'
  | 'stain_treatment';

export type LocationVerificationStatus =
  | 'unverified'
  | 'geocoded'
  | 'pin_verified'
  | 'gps_verified';

export type StorageBucket =
  | 'profile-images'
  | 'provider-documents'
  | 'service-images'
  | 'request-images'
  | 'delivery-proofs'
  | 'company-assets';

// ============================================================================
// Global Error Response Schema
// ============================================================================
export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  errorCode: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

export interface AppwriteRow {
  id: string;
  $id: string;
  created_at?: string;
  updated_at?: string;
  $createdAt?: string;
  $updatedAt?: string;
  $permissions?: string[];
  [key: string]: unknown;
}

// ============================================================================
// Public Health & Notification Config
// ============================================================================
export interface GETHealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
  integrations: {
    appwrite: 'configured' | 'not_configured';
    firebaseMessaging: 'configured' | 'not_configured';
    paymentGateway: {
      state: 'configured' | 'not_configured';
      provider: string | null;
      mode: 'test' | 'live';
    };
    logistics: {
      state: 'configured' | 'not_configured';
      provider: string | null;
    };
    geocoding: {
      state: 'configured' | 'not_configured';
      provider: string | null;
    };
    sms: {
      state: 'configured' | 'not_configured';
      provider: string | null;
    };
  };
  realtime: {
    status: string;
    transport: string;
    databaseId: string | null;
    databaseName: string;
    channels: string[];
    rowSecurityEnforced: boolean;
  };
  storage: {
    status: string;
    endpoint: string | null;
    buckets: {
      id: string;
      name: string;
      public: boolean;
      maxSizeBytes: number;
      allowedMimes: string[];
    }[];
  };
}

export interface GETNotificationsFirebaseConfigResponse {
  projectId: string | null;
  apiKey: string | null;
  authDomain: string | null;
  storageBucket: string | null;
  messagingSenderId: string | null;
  appId: string | null;
  vapidKey: string | null;
  serviceWorkerPath: string;
  serverPushStatus: 'configured' | 'not_configured';
  authMode: 'not_configured' | 'service_account' | 'adc';
}

// ============================================================================
// Customer Auth (/api/v1/customer/auth/*)
// ============================================================================
export interface CustomerRegisterDto {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  display_name?: string;
  phone?: string;
  profile_url?: string;
}

export interface POSTCustomerAuthRegisterResponse {
  userId: string;
  email: string;
  role: UserRole;
  emailVerificationRequired: boolean;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface CustomerAuthSessionUser {
  id: string;
  email: unknown;
  role: UserRole;
  accountStatus: unknown;
  emailVerified: boolean;
  phoneVerified: boolean;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  fullName?: string;
  full_name?: string;
  phone?: string;
}

export interface POSTCustomerAuthLoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: CustomerAuthSessionUser;
}

export interface RefreshSessionDto {
  refreshToken: string;
}

export interface POSTCustomerAuthRefreshResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface VerifyEmailOtpDto {
  email: string;
  token: string;
}

export interface POSTCustomerAuthVerifyEmailResponse {
  emailVerified: boolean;
  userId: string;
}

export interface VerifyPhoneOtpDto {
  phone: string;
  token: string;
}

export interface POSTCustomerAuthVerifyPhoneResponse {
  phoneVerified: boolean;
  userId: string;
}

export interface ForgotPasswordDto {
  email: string;
  redirectTo?: string;
}

export interface POSTCustomerAuthForgotPasswordResponse {
  sent: boolean;
  message: string;
}

export interface ResetPasswordDto {
  newPassword: string;
}

export interface POSTCustomerAuthResetPasswordResponse {
  passwordUpdated: boolean;
}

export interface POSTCustomerAuthLogoutResponse {
  loggedOut: boolean;
}

export interface GETCustomerAuthMeResponse {
  id: string;
  email: unknown;
  phone: string | null;
  role: UserRole | unknown;
  account_status: unknown;
  email_verified: boolean;
  phone_verified: boolean;
  last_login_at: string | null;
  created_at: string;
}

// ============================================================================
// Customer Profile & Addresses (/api/v1/customer/profile, /addresses, /locations)
// ============================================================================
export interface CustomerAddressRow extends AppwriteRow {
  user_id?: string;
  label?: string | null;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  address_line?: string;
  formatted_address?: string;
  formattedAddress?: string;
  street?: string;
  city?: string | null;
  state?: string | null;
  country?: string;
  postal_code?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  landmark?: string | null;
  delivery_instructions?: string;
  deliveryInstructions?: string;
  state_id?: string | null;
  lga_id?: string | null;
  community_id?: string | null;
  geocoding_status?: 'unverified' | 'pending' | 'verified' | 'failed';
  geocoded_at?: string | null;
  location_verification_status?: LocationVerificationStatus;
  is_default?: boolean;
  isDefault?: boolean;
}

export interface GETCustomerProfileResponse extends AppwriteRow {
  first_name?: string;
  last_name?: string;
  display_name?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  profile_url?: string | null;
  avatar_url?: string | null;
  role?: string | unknown;
  is_active?: boolean;
  default_address: CustomerAddressRow | null;
}

export interface UpdateCustomerProfileDto {
  first_name?: string;
  last_name?: string;
  display_name?: string;
  phone?: string;
  profile_url?: string;
  email?: string;
  role?: string;
  is_active?: boolean;
}

export type PATCHCustomerProfileResponse = GETCustomerProfileResponse;
export type GETCustomerAddressesResponse = CustomerAddressRow[];

export interface CreateAddressDto {
  label?: string;
  recipientName?: string;
  recipientPhone?: string;
  addressLine?: string;
  formattedAddress: string;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  landmark?: string;
  deliveryInstructions?: string;
  locationVerificationStatus?: LocationVerificationStatus;
  geocodingStatus?: 'unverified' | 'pending' | 'verified' | 'failed';
  isDefault?: boolean;
}

export type POSTCustomerAddressesResponse = CustomerAddressRow;

export interface UpdateAddressDto {
  label?: string;
  recipientName?: string;
  recipientPhone?: string;
  addressLine?: string;
  formattedAddress?: string;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  landmark?: string;
  deliveryInstructions?: string;
  locationVerificationStatus?: LocationVerificationStatus;
  geocodingStatus?: 'unverified' | 'pending' | 'verified' | 'failed';
  isDefault?: boolean;
}

export type PATCHCustomerAddressesAddressIdResponse = CustomerAddressRow;

export interface DELETECustomerAddressesAddressIdResponse {
  deleted: boolean;
  addressId: string;
}

export interface CustomerProfileBookingHistoryItem {
  id: string;
  booking_reference: string;
  status: string;
  agreed_price_kobo: number;
  total_reserved_kobo: number;
  scheduled_date: string;
  scheduled_time: string;
  provider_id: string;
  created_at: string;
}

export type GETCustomerProfileBookingHistoryResponse = CustomerProfileBookingHistoryItem[];

export interface GeocodedLocationResult {
  formattedAddress: string;
  street: string | null;
  city: string | null;
  state: string | null;
  country: string;
  postalCode: string | null;
  latitude: number;
  longitude: number;
  placeId: string;
  source: string;
}

export type GETCustomerLocationsSearchResponse = GeocodedLocationResult[];
export type GETCustomerLocationsReverseResponse = GeocodedLocationResult;

export interface GETCustomerLocationsMapConfigResponse {
  provider: string;
  geocoder: string;
  tileUrlTemplate: string;
  attribution: string;
}

// ============================================================================
// Customer Public Provider Profile & Storage
// ============================================================================
export interface ProviderProductPriceRow {
  id: string;
  category_id: string;
  product_id: string;
  product_slug: string | null;
  product_name: string;
  default_unit: string;
  unit_price_kobo: number;
  estimated_duration_minutes: number | null;
  pickup_supported: boolean;
  delivery_supported: boolean;
}

export interface GETCustomerProvidersProviderIdResponse {
  user_id: string;
  provider_type: string;
  display_name: string;
  public_brand_name: string;
  avatar_url: string | null;
  company_logo_url: string | null;
  description: string;
  base_city: string | null;
  base_state: string | null;
  base_latitude: number | null;
  base_longitude: number | null;
  service_radius_km: number;
  operating_hours: unknown;
  verification_status: string;
  is_available: boolean;
  rating_avg: number;
  review_count: number;
  completed_jobs_count: number;
  reliability_score: number;
  product_prices: ProviderProductPriceRow[];
  services: ProviderProductPriceRow[];
}

export interface CreateSignedUploadDto {
  bucket: StorageBucket;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}

export interface POSTCustomerStorageSignedUploadResponse {
  bucket: StorageBucket;
  fileId: string;
  storagePath: string;
  uploadEndpoint: string;
  signedUploadUrl: string;
  projectId: string;
  permissions: string[];
  isPublic: boolean;
  publicUrl: string | null;
  fileName: string;
}

export interface CreateSignedDownloadDto {
  bucket: StorageBucket;
  storagePath: string;
}

export interface POSTCustomerStorageSignedDownloadResponse {
  bucket: StorageBucket;
  fileId: string;
  storagePath: string;
  url: string;
  expiresInSeconds: number | null;
}

// ============================================================================
// Customer Categories, Products & Services ('customer-catalogue')
// ============================================================================
export type CustomerCatalogueAction =
  | 'get_service_groups'
  | 'get_service_categories'
  | 'get_subcategories'
  | 'get_catalogue_products'
  | 'get_product_details'
  | 'get_product_variations'
  | 'get_service_operations'
  | 'search_catalogue_products';

export interface CustomerServiceGroupRow {
  id: string;
  $id?: string;
  name?: string;
  slug?: string;
  description?: string;
  icon?: string | null;
  image_url?: string | null;
  imageUrl?: string | null;
  is_active?: boolean;
  isActive?: boolean;
  sort_order?: number;
  sortOrder?: number;
  [key: string]: unknown;
}

export interface CustomerServiceOperationRow {
  id: string;
  $id?: string;
  service_group_id?: string;
  serviceGroupId?: string;
  category_id?: string;
  categoryId?: string;
  code?: ServiceOperation | string;
  slug?: string;
  name?: string;
  label?: string;
  description?: string;
  icon?: string | null;
  is_active?: boolean;
  isActive?: boolean;
  sort_order?: number;
  sortOrder?: number;
  [key: string]: unknown;
}

export interface CustomerProductVariationRow {
  id?: string;
  $id?: string;
  product_id?: string;
  productId?: string;
  group?: string;
  group_id?: string;
  group_label?: string;
  groupLabel?: string;
  variation_type?: string;
  type?: string;
  name?: string;
  label?: string;
  value?: string;
  swatch_hex?: string;
  swatchHex?: string;
  color?: string;
  hex?: string;
  is_active?: boolean;
  isActive?: boolean;
  sort_order?: number;
  sortOrder?: number;
  [key: string]: unknown;
}

export interface CustomerSubcategoryRow {
  id?: string;
  $id?: string;
  category_id?: string;
  categoryId?: string;
  name?: string;
  slug?: string;
  description?: string;
  image_url?: string | null;
  imageUrl?: string | null;
  is_active?: boolean;
  isActive?: boolean;
  sort_order?: number;
  sortOrder?: number;
  keywords?: string[];
  tags?: string[];
  [key: string]: unknown;
}

export interface CustomerCategoryRow {
  id: string;
  $id?: string;
  service_group_id?: string;
  serviceGroupId?: string;
  name?: string;
  slug?: string;
  description?: string;
  image_url?: string | null;
  imageUrl?: string | null;
  is_active?: boolean;
  isActive?: boolean;
  sort_order?: number;
  sortOrder?: number;
  subcategories?: CustomerSubcategoryRow[];
  [key: string]: unknown;
}

export type GETCustomerCategoriesResponse = CustomerCategoryRow[];

export interface CustomerProductSummaryRef {
  id: string;
  name: string;
  slug: string;
  image_url?: string | null;
  imageUrl?: string | null;
}

export interface CustomerProductRow extends AppwriteRow {
  name?: string;
  slug?: string;
  description?: string;
  default_unit?: string;
  image_urls?: string[] | string;
  imageUrls?: string[] | string;
  category_id?: string;
  subcategory_id?: string;
  service_group_id?: string;
  base_price_kobo?: number;
  is_active?: boolean;
  isActive?: boolean;
  sort_order?: number;
  sortOrder?: number;
  keywords?: string[];
  tags?: string[];
  search_keywords?: string[];
  supported_operations?: ServiceOperation[];
  supportedOperations?: ServiceOperation[];
  attributes?: Record<string, unknown>;
  variations?: unknown;
  variants?: unknown;
  options?: unknown;
  colors?: string[];
  colours?: string[];
  sizes?: string[];
  category: CustomerProductSummaryRef | null;
  subcategory: CustomerProductSummaryRef | null;
}

export interface CataloguePaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GETCustomerProductsResponse {
  items: CustomerProductRow[];
  pagination: CataloguePaginationMeta;
}

export type GETCustomerProductsProductIdResponse = CustomerProductRow;

export interface GetCatalogueProductsQuery {
  category_id?: string;
  subcategory_id?: string;
  service_group_id?: string;
  page?: number;
  limit?: number;
}

export interface SearchCatalogueProductsQuery {
  search: string;
  category_id?: string;
  subcategory_id?: string;
  service_group_id?: string;
  page?: number;
  limit?: number;
}

export interface CustomerCatalogueEnvelope {
  service_groups?: CustomerServiceGroupRow[];
  service_categories?: CustomerCategoryRow[];
  categories?: CustomerCategoryRow[];
  subcategories?: CustomerSubcategoryRow[];
  service_subcategories?: CustomerSubcategoryRow[];
  products?: CustomerProductRow[];
  catalogue_products?: CustomerProductRow[];
  items?: CustomerProductRow[];
  product?: CustomerProductRow;
  product_details?: CustomerProductRow;
  variations?: CustomerProductVariationRow[];
  product_variations?: CustomerProductVariationRow[];
  service_operations?: CustomerServiceOperationRow[];
  operations?: CustomerServiceOperationRow[];
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    total_pages?: number;
  };
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  total_pages?: number;
  data?: unknown;
  [key: string]: unknown;
}

export interface CustomerServiceOfferingRow extends AppwriteRow {
  unit_price_kobo?: number;
  service_operation?: ServiceOperation;
  estimated_duration_minutes?: number | null;
  pickup_supported?: boolean;
  delivery_supported?: boolean;
  provider: {
    user_id: string;
    public_brand_name: string;
    rating_avg: number;
    verification_status: string;
    base_city: string | null;
  };
  product: {
    id: string;
    slug: string;
    name: string;
    description: string;
    default_unit: string;
    image_urls: string[] | string;
  } | null;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export type GETCustomerServicesResponse = CustomerServiceOfferingRow[];

// ============================================================================
// Customer Orders, Matches & Bookings
// ============================================================================
export interface OrderItemInputDto {
  productId: string;
  serviceOperation?: ServiceOperation;
  quantity: number;
  notes?: string;
}

export interface CreateOrderDto {
  categoryId: string;
  subcategoryId?: string;
  items: OrderItemInputDto[];
  addressId?: string;
  formattedAddress?: string;
  latitude?: number;
  longitude?: number;
  locationVerificationStatus?: LocationVerificationStatus;
  landmark?: string;
  deliveryInstructions?: string;
  preferredDate: string;
  preferredTime: string;
  requiresPickup?: boolean;
  requiresReturnDelivery?: boolean;
  additionalInstructions?: string;
}

export interface UpdateOrderDto {
  items?: OrderItemInputDto[];
  addressId?: string;
  formattedAddress?: string;
  latitude?: number;
  longitude?: number;
  locationVerificationStatus?: LocationVerificationStatus;
  landmark?: string;
  deliveryInstructions?: string;
  preferredDate?: string;
  preferredTime?: string;
  requiresPickup?: boolean;
  requiresReturnDelivery?: boolean;
  additionalInstructions?: string;
}

export interface CancelOrderDto {
  reason?: string;
}

export interface CustomerOrderRow extends AppwriteRow {
  order_reference?: string;
  category_id?: string;
  preferred_date?: string;
  preferred_time?: string;
  requires_pickup?: boolean;
  requires_return_delivery?: boolean;
  status?: string;
  formatted_address?: string;
  additional_instructions?: string;
  items: AppwriteRow[];
  category: {
    id: string;
    name: unknown;
    slug: unknown;
  } | null;
  matches?: AppwriteRow[];
}

export type GETCustomerOrdersResponse = CustomerOrderRow[];
export type POSTCustomerOrdersResponse = CustomerOrderRow;
export type GETCustomerOrdersOrderIdResponse = CustomerOrderRow & {matches: AppwriteRow[]};
export type PATCHCustomerOrdersOrderIdResponse = CustomerOrderRow & {matches: AppwriteRow[]};
export type POSTCustomerOrdersOrderIdCancelResponse = AppwriteRow;

export interface OrderMatchLineItem {
  productId: string;
  productSlug: string;
  productName: string;
  serviceOperation?: ServiceOperation;
  providerProductPriceId: string;
  quantity: number;
  unitPriceKobo: number;
  lineTotalKobo: number;
}

export interface CustomerOrderMatch {
  providerId: string;
  publicBrandName: string;
  providerType: string;
  verificationStatus: string;
  isAvailable: boolean;
  ratingAvg: number;
  reviewCount: number;
  completedJobsCount: number;
  distanceKm: number;
  subtotalKobo: number;
  platformFeeKobo: number;
  estimatedTotalKobo: number;
  lineItems: OrderMatchLineItem[];
  matchScore: number;
  scoreBreakdown: Record<string, number>;
  branchId?: string;
  branchName?: string;
  branchAddress?: string;
  branchLatitude?: number;
  branchLongitude?: number;
  deliveryFeeKobo?: number;
  expiresAt?: string;
}

export type GETCustomerOrdersOrderIdMatchesResponse = CustomerOrderMatch[];
export type POSTCustomerOrdersOrderIdMatchesRefreshResponse = CustomerOrderMatch[];

export interface BookOrderDto {
  providerId: string;
  deliveryFeeKobo?: number;
  paymentMethod?: 'kora' | 'wallet';
  idempotencyKey?: string;
  callbackUrl?: string;
}

export interface POSTCustomerOrdersOrderIdBookResponse {
  order: AppwriteRow;
  booking: AppwriteRow;
  payment: AppwriteRow | null;
}

export interface CustomerBookingRow extends AppwriteRow {
  booking_reference?: string;
  order_id?: string;
  provider_id?: string;
  branch_id?: string;
  branch_name?: string;
  branch_address?: string;
  branch_latitude?: number | null;
  branch_longitude?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  status?: string;
  payment_status?: string;
  agreed_price_kobo?: number;
  platform_fee_kobo?: number;
  delivery_fee_kobo?: number;
  pickup_fee_kobo?: number;
  return_fee_kobo?: number;
  total_reserved_kobo?: number;
  scheduled_date?: string;
  scheduled_time?: string;
  formatted_address?: string;
  requires_pickup?: boolean;
  requires_return_delivery?: boolean;
  pickup_confirmed_at?: string | null;
  allocation_status?: string | null;
  items: AppwriteRow[];
  history: AppwriteRow[];
  dispatches?: AppwriteRow[];
}

export type GETCustomerBookingsResponse = CustomerBookingRow[];
export type GETCustomerBookingsBookingIdResponse = CustomerBookingRow & {dispatches: AppwriteRow[]};

export interface CancelBookingDto {
  reason: string;
}

export interface POSTCustomerBookingsBookingIdCancelResponse extends AppwriteRow {
  refundReleased: boolean;
}

export interface OpenDisputeDto {
  reason: string;
  description: string;
}

export type POSTCustomerBookingsBookingIdDisputesResponse = AppwriteRow;

// ============================================================================
// Customer Notifications & Reviews
// ============================================================================
export interface RegisterDeviceTokenDto {
  deviceToken: string;
  platform: 'web' | 'android' | 'ios';
  appType: 'customer' | 'provider' | 'admin';
}

export type POSTCustomerNotificationsDevicesResponse = AppwriteRow;

export interface RemoveDeviceTokenDto {
  deviceToken: string;
}

export interface DELETECustomerNotificationsDevicesResponse {
  removed: boolean;
}

export interface SendTestPushDto {
  title?: string;
  body?: string;
}

export interface POSTCustomerNotificationsTestPushResponse {
  notification: AppwriteRow;
  pushStatus: {
    status: 'not_configured' | 'failed' | 'sent' | 'partial_failure';
    successCount: number;
    failureCount: number;
    invalidTokens: string[];
    reason?: string;
  };
}

export interface CustomerNotificationRow extends AppwriteRow {
  title?: string;
  body?: string;
  message?: string;
  category?: string;
  is_read?: boolean;
  read?: boolean;
  action_url?: string;
}

export type GETCustomerNotificationsResponse = CustomerNotificationRow[];
export type PATCHCustomerNotificationsNotificationIdReadResponse = CustomerNotificationRow;

export interface CustomerReviewRow extends AppwriteRow {
  booking_id?: string;
  rating?: number;
  comment?: string;
  service_name?: string;
  provider: {
    user_id: string;
    public_brand_name: string;
  } | null;
}

export type GETCustomerReviewsResponse = CustomerReviewRow[];

export interface CreateReviewDto {
  bookingId: string;
  rating: number;
  comment: string;
}

export type POSTCustomerReviewsResponse = AppwriteRow;

export interface FlagReviewDto {
  reason: string;
}

export type POSTCustomerReviewsReviewIdReportResponse = AppwriteRow;

// ============================================================================
// Customer Wallet (/api/v1/customer/wallet*)
// ============================================================================
export interface GETCustomerWalletResponse {
  id: string;
  user_id: string;
  currency: string;
  available_balance_kobo: number;
  reserved_balance_kobo: number;
  total_earned_kobo: number;
  status: string;
  updated_at: string;
}

export interface CustomerWalletTransactionRow extends AppwriteRow {
  ledger_entries: AppwriteRow[];
}

export type GETCustomerWalletTransactionsResponse = CustomerWalletTransactionRow[];
export type GETCustomerWalletRefundsResponse = AppwriteRow[];

// ============================================================================
// Customer Payments & Kora Pay (/api/v1/customer/payments*)
// ============================================================================
export interface InitBookingPaymentDto {
  idempotencyKey: string;
  callbackUrl?: string;
}

export interface CustomerPaymentRow extends AppwriteRow {
  reference?: string;
  payment_reference?: string;
  booking_id?: string;
  booking_reference?: string;
  order_id?: string;
  authorization_url?: string;
  checkout_url?: string;
  payment_url?: string;
  authorizationUrl?: string;
  checkoutUrl?: string;
  paymentUrl?: string;
  status?: string;
  payment_state?: CustomerPaymentState;
  settlement_state?: CustomerSettlementState;
  amount_kobo?: number;
  currency?: string;
  payment_method?: string;
  channel?: string;
  gateway?: string;
  description?: string;
  paid_at?: string;
  failure_reason?: string;
}

export type POSTCustomerPaymentsBookingsBookingIdInitializeResponse = CustomerPaymentRow;

export interface InitWalletFundingPaymentDto {
  amountKobo: number;
  idempotencyKey: string;
  callbackUrl?: string;
}

export type POSTCustomerPaymentsFundWalletResponse = CustomerPaymentRow;

export type CustomerPaymentState =
  | 'payment_initiated'
  | 'payment_successful'
  | 'payment_failed'
  | 'refunded'
  | 'partially_refunded';

export type CustomerSettlementState = 'unsettled' | 'funds_settled' | 'funds_available';

export type GETCustomerPaymentsVerifyReferenceResponse =
  | {
      alreadyVerified: boolean;
      payment: CustomerPaymentRow;
      verified?: null;
      status?: null;
      paymentState?: null;
      settlementState?: null;
      reference?: null;
    }
  | {
      verified: boolean;
      status: string;
      paymentState: CustomerPaymentState;
      settlementState: CustomerSettlementState;
      reference: string;
      payment: CustomerPaymentRow;
      alreadyVerified?: null;
    }
  | {
      verified: boolean;
      status: 'failed' | 'pending';
      settlementState: CustomerSettlementState;
      reference: string;
      alreadyVerified?: null;
      payment?: null;
      paymentState?: null;
    };

export interface BankDirectoryItem {
  name: string;
  slug: string;
  code: string;
  country?: string;
}

export type GETCustomerPaymentsBanksResponse = BankDirectoryItem[];
export type GETCustomerPaymentsResponse = CustomerPaymentRow[];

// ============================================================================
// Customer Logistics (/api/v1/customer/logistics*)
// ============================================================================
export type LogisticsLeg = 'customer_to_provider' | 'provider_to_customer';

export interface RequestLogisticsQuoteDto {
  bookingId: string;
  leg: LogisticsLeg;
}

export interface LogisticsQuoteOption {
  quoteId: string;
  providerName: string;
  serviceLevel: string;
  deliveryFeeKobo: number;
  estimatedPickupAt: string;
  estimatedDeliveryAt: string;
  expiresAt: string;
}

export type POSTCustomerLogisticsQuotesResponse = LogisticsQuoteOption[];

export interface FundLogisticsAllocationDto {
  bookingId: string;
  leg: LogisticsLeg;
  idempotencyKey: string;
  amountKobo?: number;
}

export type POSTCustomerLogisticsAllocationsFundResponse = AppwriteRow;

export interface CreateDispatchDto {
  bookingId: string;
  leg: LogisticsLeg;
  quoteId: string;
}

export interface DispatchRiderInfo {
  externalRiderId: string;
  name: string;
  phone: string | null;
  vehicleType: string | null;
  vehiclePlate: string | null;
  photoUrl: string | null;
}

export interface POSTCustomerLogisticsDispatchesResponse {
  dispatch: AppwriteRow;
  allocation: AppwriteRow;
  rider: DispatchRiderInfo | null;
}

export interface ConfirmPickupDto {
  pin?: string;
  notes?: string;
}

export type POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse = AppwriteRow;

export interface ConfirmDeliveryDto {
  pin?: string;
  notes?: string;
}

export interface POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse {
  booking: AppwriteRow;
  capture: {
    earning: AppwriteRow | null;
    holdUntil: string;
    transactionId?: string | null;
    reference?: string | null;
  };
}

export interface CancelDispatchDto {
  reason: string;
}

export type POSTCustomerLogisticsDispatchesDispatchIdCancelResponse = AppwriteRow;

// ============================================================================
// Customer Tracking (/api/v1/customer/tracking*)
// ============================================================================
export interface GETCustomerTrackingBookingsBookingIdResponse {
  dispatchReference: string;
  leg: LogisticsLeg | string;
  status: string;
  riderName: string;
  estimatedPickupArrival: string | null;
  estimatedDeliveryArrival: string | null;
  riderLocation: {
    latitude: number | null;
    longitude: number | null;
    updatedAt: string | null;
  } | null;
  callEnabled: boolean;
  callPhoneNumber: string | null;
  chatEnabled: boolean;
  chatChannelId: string | null;
  trackingUrl: string | null;
  riderPhotoUrl?: string | null;
  vehicleType?: string | null;
  vehiclePlate?: string | null;
  pickupConfirmedAt?: string | null;
  allocationStatus?: string | null;
  failureReason?: string | null;
}

