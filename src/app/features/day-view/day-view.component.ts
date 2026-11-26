import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { RoomService } from '../../services/room.service';
import { BookingService } from '../../services/booking.service';
import { AuthService } from '../../core/auth.service';
import { Room, TimeSlot, User } from '../../models/booking.models';

@Component({
  selector: 'app-day-view',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>Day Schedule View (09:00 – 18:00)</h2>
    <div class="card filter-bar">
      <div>
        <label>Select Room</label>
        <select [ngModel]="selectedRoomId()" (ngModelChange)="onRoomChange($event)">
          @for (r of rooms(); track r.id) {
            <option [ngValue]="r.id">{{ r.name }} (Floor {{ r.floor }})</option>
          }
        </select>
      </div>
      <div>
        <label>Select Date</label>
        <input type="date" [ngModel]="selectedDate()" (ngModelChange)="onDateChange($event)" />
      </div>
    </div>

    <div class="timeline-grid">
      @for (slot of slots(); track slot.start) {
        <div class="slot-row" [class.slot-booked]="slot.isBooked" [class.slot-free]="!slot.isBooked">
          <span class="slot-time">{{ slot.start }} – {{ slot.end }}</span>
          @if (slot.isBooked) {
            <span class="slot-info">
              <strong>BOOKED:</strong> {{ slot.booking?.title }} — <em>by {{ slot.bookedByName }}</em>
            </span>
          } @else {
            <span class="slot-info">Available</span>
          }
        </div>
      }
    </div>
  `
})
export class DayViewComponent implements OnInit {
  private roomService = inject(RoomService);
  private bookingService = inject(BookingService);
  private auth = inject(AuthService);

  rooms = signal<Room[]>([]);
  users = signal<User[]>([]);
  selectedRoomId = signal<number>(1);
  selectedDate = signal<string>('2026-11-25');
  slots = signal<TimeSlot[]>([]);

  ngOnInit(): void {
    forkJoin({
      rooms: this.roomService.getRooms(),
      users: this.auth.getAllUsers()
    }).subscribe(({ rooms, users }) => {
      this.rooms.set(rooms);
      this.users.set(users);
      if (rooms.length > 0) {
        this.selectedRoomId.set(rooms[0].id);
      }
      this.loadSchedule();
    });
  }

  onRoomChange(roomId: number): void {
    this.selectedRoomId.set(Number(roomId));
    this.loadSchedule();
  }

  onDateChange(date: string): void {
    this.selectedDate.set(date);
    this.loadSchedule();
  }

  loadSchedule(): void {
    this.bookingService
      .getBookingsByRoomAndDate(this.selectedRoomId(), this.selectedDate())
      .subscribe(bookings => {
        this.slots.set(this.bookingService.buildDaySlots(bookings, this.users()));
      });
  }
}