export type RoleName = 'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE' | 'ADMIN';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING';

export interface User {
  userId: number;
  fullName: string;
  email: string;
  phone?: string;
  role: RoleName;
  accountStatus: AccountStatus;
}
