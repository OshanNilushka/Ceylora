export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';

export type ServiceType = 'HOTEL' | 'TOUR' | 'GUIDE';

export interface BookingSummary {
  bookingReference: string;
  serviceType: ServiceType;
  serviceName: string;
  startDate: string;
  endDate?: string;
  guests: number;
  totalAmount?: number;
  status: BookingStatus;
  createdAt: string;
}
