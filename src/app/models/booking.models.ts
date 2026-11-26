export type UserRole = 'Employee' | 'Admin';

export interface User {
  id: number;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
}

export interface AuthSession {
  user: Omit<User, 'password'>;
  token: string;
}

export interface Room {
  id: number;
  name: string;
  capacity: number;
  floor: number;
  equipment: string[];
  active: boolean;
}

export interface Booking {
  id?: number;
  roomId: number;
  userId: number;
  title: string;
  date: string;   // YYYY-MM-DD
  start: string;  // HH:mm (24h)
  end: string;    // HH:mm (24h)
}

export interface TimeSlot {
  start: string;
  end: string;
  isBooked: boolean;
  booking?: Booking;
  bookedByName?: string;
}