import {Routes} from '@angular/router';
import {authGuard, guestGuard} from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'dashboard',
    redirectTo: '',
    pathMatch: 'full',
  },
  // Auth & Onboarding
  {
    path: 'splash',
    loadComponent: () => import('./features/auth/splash-page').then((m) => m.SplashPage),
  },
  {
    path: 'onboarding',
    loadComponent: () => import('./features/auth/onboarding-page').then((m) => m.OnboardingPage),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register-page').then((m) => m.RegisterPage),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/forgot-password-page').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./features/auth/reset-password-page').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'location-setup',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/location-setup-page').then((m) => m.LocationSetupPage),
  },
  // Discovery & Provider Profile
  {
    path: 'search',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discovery/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'categories',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/discovery/categories-page').then((m) => m.CategoriesPage),
  },
  {
    path: 'categories/:categoryId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/discovery/service-listing-page').then((m) => m.ServiceListingPage),
  },
  {
    path: 'providers',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/discovery/providers-page').then((m) => m.ProvidersPage),
  },
  {
    path: 'providers/:providerId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/discovery/provider-profile-page').then((m) => m.ProviderProfilePage),
  },
  // Dedicated Launch Service Pages
  {
    path: 'services/laundry',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/services/laundry-page').then((m) => m.LaundryPage),
  },
  {
    path: 'services/home-cleaning',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/services/home-cleaning-page').then((m) => m.HomeCleaningPage),
  },
  {
    path: 'services/upholstery',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/services/upholstery-page').then((m) => m.UpholsteryPage),
  },
  // Guided Booking Flow
  {
    path: 'book',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/booking/booking-flow-page').then((m) => m.BookingFlowPage),
  },
  // Offers & Negotiation
  {
    path: 'requests/:requestId/offers',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/offers/offers-received-page').then((m) => m.OffersReceivedPage),
  },
  {
    path: 'requests/:requestId/offers/:offerId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/offers/offer-details-page').then((m) => m.OfferDetailsPage),
  },
  {
    path: 'requests/:requestId/offers/:offerId/counter',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/offers/counteroffer-page').then((m) => m.CounterofferPage),
  },
  {
    path: 'requests/:requestId/offers/:offerId/history',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/offers/negotiation-history-page').then(
        (m) => m.NegotiationHistoryPage,
      ),
  },
  {
    path: 'requests/:requestId/accepted/:bookingId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/offers/offer-accepted-page').then((m) => m.OfferAcceptedPage),
  },
  {
    path: 'order-summary/:requestId/:offerId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/booking/order-summary-page').then((m) => m.OrderSummaryPage),
  },
  // Bookings & Job Tracking
  {
    path: 'bookings',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bookings/bookings-page').then((m) => m.BookingsPage),
  },
  {
    path: 'bookings/:bookingId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bookings/booking-details-page').then((m) => m.BookingDetailsPage),
  },
  {
    path: 'bookings/:bookingId/track',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bookings/rider-tracking-page').then((m) => m.RiderTrackingPage),
  },
  {
    path: 'bookings/:bookingId/progress',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bookings/job-progress-page').then((m) => m.JobProgressPage),
  },
  {
    path: 'bookings/:bookingId/chat',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bookings/booking-chat-page').then((m) => m.BookingChatPage),
  },
  {
    path: 'bookings/:bookingId/complete',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bookings/service-completion-page').then(
        (m) => m.ServiceCompletionPage,
      ),
  },
  {
    path: 'bookings/:bookingId/review',
    canActivate: [authGuard],
    loadComponent: () => import('./features/bookings/review-page').then((m) => m.ReviewPage),
  },
  {
    path: 'provider',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/provider-portal/provider-receiving-page').then(
        (m) => m.ProviderReceivingPage,
      ),
  },
  // Activity
  {
    path: 'activity',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/activity/activity-page').then((m) => m.ActivityPage),
  },
  {
    path: 'notifications',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/activity/activity-page').then((m) => m.ActivityPage),
  },
  // Payments & Checkout
  {
    path: 'wallet',
    canActivate: [authGuard],
    loadComponent: () => import('./features/wallet/wallet-page').then((m) => m.WalletPage),
  },
  {
    path: 'payments/methods',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/wallet/payment-methods-page').then((m) => m.PaymentMethodsPage),
  },
  {
    path: 'payments/history',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/wallet/transaction-history-page').then(
        (m) => m.TransactionHistoryPage,
      ),
  },
  {
    path: 'checkout/:bookingId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/wallet/checkout-page').then((m) => m.CheckoutPage),
  },
  {
    path: 'checkout/:bookingId/result',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/wallet/payment-result-page').then((m) => m.PaymentResultPage),
  },
  // Customer Profile & Settings
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage),
  },
  {
    path: 'profile/edit',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/edit-profile-page').then((m) => m.EditProfilePage),
  },
  {
    path: 'profile/addresses',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/saved-addresses-page').then((m) => m.SavedAddressesPage),
  },
  {
    path: 'profile/support',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/support-page').then((m) => m.SupportPage),
  },
  {
    path: 'profile/settings',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/settings-page').then((m) => m.SettingsPage),
  },
  {
    path: 'profile/reviews',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/my-reviews-page').then((m) => m.MyReviewsPage),
  },
  {
    path: 'profile/legal/:doc',
    loadComponent: () => import('./features/profile/legal-page').then((m) => m.LegalPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
