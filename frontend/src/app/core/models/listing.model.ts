export interface Destination {
  destinationId: number;
  name: string;
  description: string;
  district: string;
  category: string;
  latitude?: number;
  longitude?: number;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'ARCHIVED';
}

export interface Hotel {
  hotelId: number;
  ownerUserId: number;
  destinationId: number;
  name: string;
  description: string;
  address: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface Room {
  roomId: number;
  hotelId: number;
  roomType: string;
  capacity: number;
  pricePerNight: number;
  facilities: string[];
  activeStatus: boolean;
}

export interface TourPackage {
  tourId: number;
  guideId: number;
  destinationId: number;
  title: string;
  description: string;
  duration: string;
  price: number;
  capacity: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface GuideProfile {
  guideId: number;
  userId: number;
  bio: string;
  languages: string[];
  experience: string;
  serviceArea: string;
  dailyRate: number;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}
