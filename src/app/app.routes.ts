import {Routes} from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  // Auth & Onboarding (Screens 1-5)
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
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register-page').then((m) => m.RegisterPage),
  },
  {
    path: 'location-setup',
    loadComponent: () =>
      import('./features/auth/location-setup-page').then((m) => m.LocationSetupPage),
  },
  // Discovery & Provider Profile (Screens 7-11)
  {
    path: 'search',
    loadComponent: () => import('./features/discovery/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./features/discovery/categories-page').then((m) => m.CategoriesPage),
  },
  {
    path: 'categories/:categoryId',
    loadComponent: () =>
      import('./features/discovery/service-listing-page').then((m) => m.ServiceListingPage),
  },
  {
    path: 'providers',
    loadComponent: () =>
      import('./features/discovery/providers-page').then((m) => m.ProvidersPage),
  },
  {
    path: 'providers/:providerId',
    loadComponent: () =>
      import('./features/discovery/provider-profile-page').then((m) => m.ProviderProfilePage),
  },
  // Guided Booking Flow (Screens 12-19)
  {
    path: 'book',
    loadComponent: () =>
      import('./features/booking/booking-flow-page').then((m) => m.BookingFlowPage),
  },
  // Offers & Negotiation (Screens 20-24)
  {
    path: 'requests/:requestId/offers',
    loadComponent: () =>
      import('./features/offers/offers-received-page').then((m) => m.OffersReceivedPage),
  },
  {
    path: 'requests/:requestId/offers/:offerId',
    loadComponent: () =>
      import('./features/offers/offer-details-page').then((m) => m.OfferDetailsPage),
  },
  {
    path: 'requests/:requestId/offers/:offerId/counter',
    loadComponent: () =>
      import('./features/offers/counteroffer-page').then((m) => m.CounterofferPage),
  },
  {
    path: 'requests/:requestId/offers/:offerId/history',
    loadComponent: () =>
      import('./features/offers/negotiation-history-page').then(
        (m) => m.NegotiationHistoryPage,
      ),
  },
  {
    path: 'requests/:requestId/accepted/:bookingId',
    loadComponent: () =>
      import('./features/offers/offer-accepted-page').then((m) => m.OfferAcceptedPage),
  },
  // Bookings & Job Tracking (Screens 25-29)
  {
    path: 'bookings',
    loadComponent: () =>
      import('./features/bookings/bookings-page').then((m) => m.BookingsPage),
  },
  {
    path: 'bookings/:bookingId',
    loadComponent: () =>
      import('./features/bookings/booking-details-page').then((m) => m.BookingDetailsPage),
  },
  {
    path: 'bookings/:bookingId/progress',
    loadComponent: () =>
      import('./features/bookings/job-progress-page').then((m) => m.JobProgressPage),
  },
  {
    path: 'bookings/:bookingId/chat',
    loadComponent: () =>
      import('./features/bookings/booking-chat-page').then((m) => m.BookingChatPage),
  },
  {
    path: 'bookings/:bookingId/complete',
    loadComponent: () =>
      import('./features/bookings/service-completion-page').then(
        (m) => m.ServiceCompletionPage,
      ),
  },
  {
    path: 'bookings/:bookingId/review',
    loadComponent: () => import('./features/bookings/review-page').then((m) => m.ReviewPage),
  },
  // Activity (Screen 30)
  {
    path: 'activity',
    loadComponent: () =>
      import('./features/activity/activity-page').then((m) => m.ActivityPage),
  },
  // Payments & Checkout (Screens 31-35)
  {
    path: 'wallet',
    loadComponent: () => import('./features/wallet/wallet-page').then((m) => m.WalletPage),
  },
  {
    path: 'payments/methods',
    loadComponent: () =>
      import('./features/wallet/payment-methods-page').then((m) => m.PaymentMethodsPage),
  },
  {
    path: 'payments/history',
    loadComponent: () =>
      import('./features/wallet/transaction-history-page').then(
        (m) => m.TransactionHistoryPage,
      ),
  },
  {
    path: 'checkout/:bookingId',
    loadComponent: () =>
      import('./features/wallet/checkout-page').then((m) => m.CheckoutPage),
  },
  {
    path: 'checkout/:bookingId/result',
    loadComponent: () =>
      import('./features/wallet/payment-result-page').then((m) => m.PaymentResultPage),
  },
  // Customer Profile & Settings (Screens 36-40)
  {
    path: 'profile',
    loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage),
  },
  {
    path: 'profile/edit',
    loadComponent: () =>
      import('./features/profile/edit-profile-page').then((m) => m.EditProfilePage),
  },
  {
    path: 'profile/addresses',
    loadComponent: () =>
      import('./features/profile/saved-addresses-page').then((m) => m.SavedAddressesPage),
  },
  {
    path: 'profile/support',
    loadComponent: () => import('./features/profile/support-page').then((m) => m.SupportPage),
  },
  {
    path: 'profile/settings',
    loadComponent: () =>
      import('./features/profile/settings-page').then((m) => m.SettingsPage),
  },
  {
    path: 'profile/reviews',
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
