import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, switchMap, throwError } from 'rxjs';
import { Booking, TimeSlot, User } from '../models/booking.models';

@Injectable({ providedIn: 'root' })
export class BookingService {
  private http = inject(HttpClient);
  private readonly API_URL = 'http://localhost:3000/bookings';

  
  toMinutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  }

  
  getTimeOptions(): string[] {
    const times: string[] = [];
    for (let mins = 9 * 60; mins <= 18 * 60; mins += 15) {
      const h = Math.floor(mins / 60).toString().padStart(2, '0');
      const m = (mins % 60).toString().padStart(2, '0');
      times.push(`${h}:${m}`);
    }
    return times;
  }

  getBookingsByRoomAndDate(roomId: number, date: string): Observable<Booking[]> {
    const params = new HttpParams()
      .set('roomId', roomId.toString())
      .set('date', date);
    return this.http.get<Booking[]>(this.API_URL, { params });
  }

  getBookingsByDate(date: string): Observable<Booking[]> {
    const params = new HttpParams().set('date', date);
    return this.http.get<Booking[]>(this.API_URL, { params });
  }


  getPaginatedBookings(
    userId: number | null,
    page: number,
    limit: number
  ): Observable<{ data: Booking[]; total: number }> {
    let params = new HttpParams()
      .set('_page', page.toString())
      .set('_limit', limit.toString())
      .set('_sort', 'date,start')
      .set('_order', 'asc,asc');

    if (userId !== null) {
      params = params.set('userId', userId.toString());
    }

    return this.http.get<Booking[]>(this.API_URL, { params, observe: 'response' }).pipe(
      map(res => ({
        data: res.body ?? [],
        total: Number(res.headers.get('X-Total-Count') ?? (res.body?.length || 0))
      }))
    );
  }

  
  getAllBookingsForFilter(userId: number | null): Observable<Booking[]> {
    let params = new HttpParams();
    if (userId !== null) {
      params = params.set('userId', userId.toString());
    }
    return this.http.get<Booking[]>(this.API_URL, { params });
  }

  
  validateBookingRules(booking: Omit<Booking, 'id'>): string | null {
    const startMins = this.toMinutes(booking.start);
    const endMins = this.toMinutes(booking.end);

    if (startMins >= endMins) {
      return 'Start time must be strictly before end time.';
    }
    if (startMins < 9 * 60 || endMins > 18 * 60) {
      return 'Bookings must fall strictly between 09:00 and 18:00.';
    }
    if (startMins % 15 !== 0 || endMins % 15 !== 0) {
      return 'Times must be in 15-minute increments.';
    }
    if (endMins - startMins > 240) {
      return 'Maximum booking duration is 4 hours (240 minutes).';
    }

    const now = new Date();
    const bookingStartDateTime = new Date(`${booking.date}T${booking.start}:00`);
    if (bookingStartDateTime < now) {
      return 'Bookings cannot be scheduled in the past.';
    }

    return null;
  }

  createBooking(newBooking: Omit<Booking, 'id'>): Observable<Booking> {
    const ruleError = this.validateBookingRules(newBooking);
    if (ruleError) {
      return throwError(() => new Error(ruleError));
    }

    
    return this.getBookingsByRoomAndDate(Number(newBooking.roomId), newBooking.date).pipe(
      switchMap(existing => {
        const newStart = this.toMinutes(newBooking.start);
        const newEnd = this.toMinutes(newBooking.end);

        
        const conflict = existing.find(b => {
          const exStart = this.toMinutes(b.start);
          const exEnd = this.toMinutes(b.end);
          return newStart < exEnd && newEnd > exStart;
        });

        if (conflict) {
          return throwError(
            () => new Error(`Slot conflict: Room is already booked for "${conflict.title}" (${conflict.start} – ${conflict.end}).`)
          );
        }

        return this.http.post<Booking>(this.API_URL, {
          ...newBooking,
          roomId: Number(newBooking.roomId),
          userId: Number(newBooking.userId)
        });
      })
    );
  }

  cancelBooking(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`);
  }

  
  buildDaySlots(bookings: Booking[], users: User[]): TimeSlot[] {
    const slots: TimeSlot[] = [];
    for (let mins = 9 * 60; mins < 18 * 60; mins += 15) {
      const slotStart = `${Math.floor(mins / 60).toString().padStart(2, '0')}:${(mins % 60).toString().padStart(2, '0')}`;
      const nextMins = mins + 15;
      const slotEnd = `${Math.floor(nextMins / 60).toString().padStart(2, '0')}:${(nextMins % 60).toString().padStart(2, '0')}`;

      const match = bookings.find(b => {
        const bStart = this.toMinutes(b.start);
        const bEnd = this.toMinutes(b.end);
        return mins >= bStart && mins < bEnd;
      });

      const user = match ? users.find(u => Number(u.id) === Number(match.userId)) : undefined;

      slots.push({
        start: slotStart,
        end: slotEnd,
        isBooked: !!match,
        booking: match,
        bookedByName: user ? user.name : match ? `User #${match.userId}` : undefined
      });
    }
    return slots;
  }
}