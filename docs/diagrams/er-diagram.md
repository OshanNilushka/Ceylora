# Ceylora Database ER Diagram & Booking Sequence

## 1. Relational Entity-Relationship Diagram (15 Tables)

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o{ HOTELS : owns
    USERS ||--o| GUIDES : has_profile
    USERS ||--o{ HOTEL_BOOKINGS : submits
    USERS ||--o{ TOUR_BOOKINGS : submits
    USERS ||--o{ GUIDE_BOOKINGS : submits
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ WISHLISTS : saves
    USERS ||--o{ BOOKING_STATUS_HISTORY : changes

    DESTINATIONS ||--o{ DESTINATION_IMAGES : displays
    DESTINATIONS ||--o{ HOTELS : hosts
    DESTINATIONS ||--o{ TOUR_PACKAGES : features
    DESTINATIONS ||--o{ WISHLISTS : saved_in

    HOTELS ||--o{ ROOMS : contains
    ROOMS ||--o{ HOTEL_BOOKINGS : reserved_by

    GUIDES ||--o{ TOUR_PACKAGES : operates
    GUIDES ||--o{ GUIDE_BOOKINGS : booked_in
    TOUR_PACKAGES ||--o{ TOUR_BOOKINGS : booked_in

    ROLES {
        int role_id PK
        enum role_name UK
    }
    USERS {
        int user_id PK
        int role_id FK
        string full_name
        string email UK
        string password_hash
        string phone
        enum account_status
    }
    DESTINATIONS {
        int destination_id PK
        string name
        string district
        string category
        enum status
    }
    HOTELS {
        int hotel_id PK
        int owner_user_id FK
        int destination_id FK
        string name
        enum approval_status
    }
    ROOMS {
        int room_id PK
        int hotel_id FK
        string room_type
        int capacity
        decimal price_per_night
        boolean active_status
    }
    HOTEL_BOOKINGS {
        int hotel_booking_id PK
        string booking_reference UK
        int customer_id FK
        int room_id FK
        date check_in
        date check_out
        decimal total_amount
        enum status
    }
    GUIDES {
        int guide_id PK
        int user_id FK
        string service_area
        decimal daily_rate
        enum approval_status
    }
    TOUR_PACKAGES {
        int tour_id PK
        int guide_id FK
        int destination_id FK
        string title
        decimal price
        int capacity
        enum status
    }
    REVIEWS {
        int review_id PK
        int customer_id FK
        enum service_type
        int service_id
        string booking_reference UK
        int rating
        enum moderation_status
    }
    BOOKING_STATUS_HISTORY {
        int history_id PK
        string booking_reference
        enum service_type
        enum previous_status
        enum new_status
        int changed_by_user_id FK
        timestamp changed_at
    }
    PAYMENTS {
        int payment_id PK
        string booking_reference
        string provider_reference UK
        decimal amount
        string currency
        enum payment_status
    }
```

---

## 2. Real-World Booking Workflow Sequence (Ella Hotel Scenario)

```mermaid
sequenceDiagram
    actor Tourist
    participant Angular as Angular Frontend
    participant API as Express API (/api/v1)
    participant DB as PostgreSQL (Prisma)
    actor Owner as Hotel Owner
    actor Admin

    Tourist->>Angular: Search approved hotels in "Ella"
    Angular->>API: GET /api/v1/hotels?q=Ella
    API->>DB: Query hotels WHERE approval_status = APPROVED
    DB-->>Angular: Approved hotels & active rooms

    Tourist->>Angular: Submit room booking dates & guests
    Angular->>API: POST /api/v1/hotel-bookings (Bearer JWT)
    API->>DB: Check room overlap & insert PENDING booking + audit history
    DB-->>Tourist: 201 Created (CEY-HTL-... · PENDING)

    Owner->>Angular: Open Hotel Owner Dashboard
    Angular->>API: GET /api/v1/provider/bookings
    API->>DB: Query bookings WHERE hotel.owner_user_id = ownerId
    Owner->>API: PATCH /api/v1/provider/bookings/:ref { status: CONFIRMED }
    API->>DB: Transaction: verify ownership + no overlapping CONFIRMED dates
    DB-->>Owner: 200 OK (CONFIRMED + history recorded)

    Tourist->>API: GET /api/v1/me/bookings
    API-->>Tourist: Updated status = CONFIRMED

    Admin->>API: GET /api/v1/admin/dashboard
    API-->>Admin: Platform overview, approvals & bookings monitor
```
