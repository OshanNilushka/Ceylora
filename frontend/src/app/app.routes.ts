import { Routes } from '@angular/router';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { DashboardLayout } from './layouts/dashboard-layout/dashboard-layout';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'destinations',
        loadComponent: () =>
          import('./features/destinations/destinations').then((m) => m.Destinations),
      },
      {
        path: 'destinations/:id',
        loadComponent: () =>
          import('./features/destinations/destination-detail').then((m) => m.DestinationDetail),
      },
      {
        path: 'hotels',
        loadComponent: () => import('./features/hotels/hotels').then((m) => m.Hotels),
      },
      {
        path: 'tours',
        loadComponent: () => import('./features/tours/tours').then((m) => m.Tours),
      },
      {
        path: 'guides',
        loadComponent: () => import('./features/guides/guides').then((m) => m.Guides),
      },
      {
        path: 'about',
        loadComponent: () => import('./features/about/about').then((m) => m.About),
      },
      {
        path: 'auth/login',
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'auth/register',
        loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
      },
    ],
  },
  {
    path: 'dashboard',
    component: DashboardLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'customer',
        canActivate: [roleGuard('CUSTOMER')],
        loadComponent: () =>
          import('./features/dashboards/customer/customer-dashboard').then(
            (m) => m.CustomerDashboard
          ),
      },
      {
        path: 'hotel-owner',
        canActivate: [roleGuard('HOTEL_OWNER')],
        loadComponent: () =>
          import('./features/dashboards/hotel-owner/hotel-owner-dashboard').then(
            (m) => m.HotelOwnerDashboard
          ),
      },
      {
        path: 'guide',
        canActivate: [roleGuard('GUIDE')],
        loadComponent: () =>
          import('./features/dashboards/guide/guide-dashboard').then((m) => m.GuideDashboard),
      },
      {
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/dashboards/admin/admin-dashboard').then((m) => m.AdminDashboard),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/dashboards/profile/profile').then((m) => m.UserProfile),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
