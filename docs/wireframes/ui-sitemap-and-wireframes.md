# Ceylora UI Sitemap, Design Tokens & Wireframe Overview

## 1. Application Navigation Sitemap

```mermaid
flowchart TD
    Root["Ceylora Web Application"] --> Public["Public Website (PublicLayout)"]
    Root --> Auth["Authentication"]
    Root --> Dash["Role Dashboards (DashboardLayout · JWT Protected)"]

    Public --> Home["/ Home (Editorial Aerial Hero + Glass Tour Finder + Bento Destinations)"]
    Public --> Dest["/destinations (Live Search & Category Filter)"]
    Dest --> DestDetail["/destinations/:id (Destination Guide + Approved Hotels & Tours)"]
    Public --> Hotels["/hotels (Approved Hotels & Room Booking Form)"]
    Public --> Tours["/tours (Approved Tour Packages & Booking Form)"]
    Public --> Guides["/guides (Approved Local Guides & Booking Form)"]
    Public --> About["/about (Platform Mission & Overview)"]

    Auth --> Login["/auth/login (Split Editorial Login)"]
    Auth --> Register["/auth/register (3-Role Selector + Strength Meter)"]

    Dash --> CustDash["/dashboard/customer (Bookings, Wishlists, Reviews)"]
    Dash --> OwnerDash["/dashboard/hotel-owner (Hotels, Rooms, Incoming Bookings)"]
    Dash --> GuideDash["/dashboard/guide (Profile, Tour Packages, Incoming Requests)"]
    Dash --> AdminDash["/dashboard/admin (Approvals, Users, Destinations, Reviews, Bookings)"]
    Dash --> Profile["/dashboard/profile (Cover Themes, Edit Profile, Change Password, Preferences)"]
```

---

## 2. Visual Design System (Section 3.6)

| Token | Value | Usage |
| --- | --- | --- |
| `--color-primary` | `#0f6b74` | Deep ocean teal brand actions, active filters, primary buttons |
| `--color-primary-dark` | `#072f34` | Editorial headings, workflow band, dashboard sidebar |
| `--color-gold` | `#f5d142` | Editorial eyebrow accents, tour card metadata, active sidebar border |
| `--color-bg` | `#f6f7f6` | Warm light neutral page background |
| `--color-surface` | `#ffffff` | Cards, forms, modals, KPI panels |
| `--font-display` | `Montserrat` | Display headings, navigation, pills, KPI metrics |
| `--font-body` | `Inter` | Body copy, form labels, metadata |

---

## 3. Responsive Breakpoints
- **Desktop (`>= 960px`):** Full-viewport editorial hero with bottom-right frosted-glass tour finder, 3-column Bento destination grid, 280px sticky dashboard sidebar.
- **Tablet (`760px – 960px`):** Collapsible hamburger navigation drawer, 2-column Bento and planner grid.
- **Mobile (`< 760px`):** Single-column cards, inline social icons beside the `EXPLORE →` CTA, full-width glass tour search with dedicated `SEARCH` button, stacked dashboard sidebar.
