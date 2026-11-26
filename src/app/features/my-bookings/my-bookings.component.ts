// src/app/features/my-bookings/my-bookings.component.ts
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { BookingService } from '../../services/booking.service';
import { RoomService } from '../../services/room.service';
import { AuthService } from '../../core/auth.service';
import { Booking, Room, User } from '../../models/booking.models';

@Component({
  selector: 'app-my-bookings',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>{{ auth.isAdmin() ? 'All Organization Bookings' : 'My Bookings' }}</h2>

    <div class="card filter-bar">
      <div>
        <label>Time Filter</label>
        <select [ngModel]="timeFilter()" (ngModelChange)="timeFilter.set($event); page.set(1)">
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
          <option value="all">All</option>
        </select>
      </div>
      <div>
        <label>Room Filter</label>
        <select [ngModel]="roomFilter()" (ngModelChange)="roomFilter.set(+$event); page.set(1)">
          <option [value]="0">All Rooms</option>
          @for (r of rooms(); track r.id) {
            <option [value]="r.id">{{ r.name }}</option>
          }
        </select>
      </div>
    </div>

    <div class="table-wrap card">
      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Room</th>
            <th>Date</th>
            <th>Time</th>
            @if (auth.isAdmin()) { <th>Booked By</th> }
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          @for (b of paginatedBookings(); track b.id) {
            <tr>
              <td><strong>{{ b.title }}</strong></td>
              <td>{{ getRoomName(b.roomId) }}</td>
              <td>{{ b.date }}</td>
              <td>{{ b.start }} – {{ b.end }}</td>
              @if (auth.isAdmin()) { <td>{{ getUserName(b.userId) }}</td> }
              <td>
                @if (canCancel(b)) {
                  <button class="btn-sm btn-warn" (click)="cancel(b)">Cancel</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="empty-cell">No bookings match your filters.</td></tr>
          }
        </tbody>
      </table>
    </div>

    <div class="pagination">
      <button [disabled]="page() === 1" (click)="page.set(page() - 1)">Previous</button>
      <span>Page {{ page() }} of {{ totalPages() }}</span>
      <button [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">Next</button>
    </div>
  `
})
export class MyBookingsComponent implements OnInit {
  private bookingService = inject(BookingService);
  private roomService = inject(RoomService);
  auth = inject(AuthService);

  allBookings = signal<Booking[]>([]);
  rooms = signal<Room[]>([]);
  users = signal<User[]>([]);

  timeFilter = signal<'upcoming' | 'past' | 'all'>('upcoming');
  roomFilter = signal<number>(0);
  page = signal<number>(1);
  readonly pageSize = 5;

  filteredBookings = computed(() => {
    const now = new Date();
    return this.allBookings().filter(b => {
      if (this.roomFilter() !== 0 && Number(b.roomId) !== this.roomFilter()) {
        return false;
      }
      const endDt = new Date(`${b.date}T${b.end}:00`);
      if (this.timeFilter() === 'upcoming') return endDt >= now;
      if (this.timeFilter() === 'past') return endDt < now;
      return true;
    });
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredBookings().length / this.pageSize)));

  paginatedBookings = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredBookings().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    const user = this.auth.currentUser();
    if (!user) return;
    // Admins see all bookings so they can cancel any; Employees see only their own
    const targetUserId = this.auth.isAdmin() ? null : user.id;

    forkJoin({
      bookings: this.bookingService.getAllBookingsForFilter(targetUserId),
      rooms: this.roomService.getRooms(),
      users: this.auth.getAllUsers()
    }).subscribe(({ bookings, rooms, users }) => {
      this.allBookings.set(bookings);
      this.rooms.set(rooms);
      this.users.set(users);
    });
  }

  getRoomName(roomId: number): string {
    return this.rooms().find(r => Number(r.id) === Number(roomId))?.name ?? `Room #${roomId}`;
  }

  getUserName(userId: number): string {
    return this.users().find(u => Number(u.id) === Number(userId))?.name ?? `User #${userId}`;
  }

  canCancel(b: Booking): boolean {
    const user = this.auth.currentUser();
    if (!user) return false;
    return this.auth.isAdmin() || Number(b.userId) === Number(user.id);
  }

  cancel(b: Booking): void {
    if (!b.id) return;
    if (confirm(`Cancel booking "${b.title}" on ${b.date} (${b.start} – ${b.end})?`)) {
      this.bookingService.cancelBooking(b.id).subscribe(() => this.loadData());
    }
  }
}