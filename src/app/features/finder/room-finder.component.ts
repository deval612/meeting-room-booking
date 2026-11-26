import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { RoomService } from '../../services/room.service';
import { BookingService } from '../../services/booking.service';
import { Room } from '../../models/booking.models';

@Component({
  selector: 'app-room-finder',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <h2>Room Finder</h2>
    <p class="subtitle">Find available rooms that fit your team size and schedule</p>

    <form class="card filter-bar" [formGroup]="searchForm" (ngSubmit)="findRooms()">
      <div>
        <label>Date</label>
        <input type="date" formControlName="date" [min]="today" />
      </div>
      <div>
        <label>Start Time</label>
        <select formControlName="start">
          @for (t of timeOptions; track t) {
            @if (t !== '18:00') { <option [value]="t">{{ t }}</option> }
          }
        </select>
      </div>
      <div>
        <label>End Time</label>
        <select formControlName="end">
          @for (t of timeOptions; track t) {
            @if (t !== '09:00') { <option [value]="t">{{ t }}</option> }
          }
        </select>
      </div>
      <div>
        <label>Attendees</label>
        <input type="number" formControlName="attendees" min="1" />
      </div>
      <button type="submit" class="btn-primary">Search Rooms</button>
    </form>

    @if (validationError()) {
      <div class="alert-error">{{ validationError() }}</div>
    }

    @if (searched()) {
      <h3>Available Rooms ({{ availableRooms().length }})</h3>
      @if (availableRooms().length === 0) {
        <div class="card empty-state">No active rooms match your capacity and time slot.</div>
      } @else {
        <div class="room-grid">
          @for (room of availableRooms(); track room.id) {
            <div class="card room-card">
              <h3>{{ room.name }}</h3>
              <p>Floor {{ room.floor }} • Up to <strong>{{ room.capacity }}</strong> people</p>
              <div class="tags">
                @for (eq of room.equipment; track eq) {
                  <span class="tag">{{ eq }}</span>
                }
              </div>
              <button class="btn-primary" (click)="bookThisRoom(room.id)">Book This Room</button>
            </div>
          }
        </div>
      }
    }
  `
})
export class RoomFinderComponent implements OnInit {
  private fb = inject(FormBuilder);
  private roomService = inject(RoomService);
  private bookingService = inject(BookingService);
  private router = inject(Router);

  today = new Date().toISOString().split('T')[0];
  timeOptions = this.bookingService.getTimeOptions();
  availableRooms = signal<Room[]>([]);
  searched = signal(false);
  validationError = signal('');

  searchForm = this.fb.nonNullable.group({
    date: [this.today, Validators.required],
    start: ['10:00', Validators.required],
    end: ['11:00', Validators.required],
    attendees: [2, [Validators.required, Validators.min(1)]]
  });

  ngOnInit(): void {
    this.findRooms();
  }

  findRooms(): void {
    const val = this.searchForm.getRawValue();
    const ruleErr = this.bookingService.validateBookingRules({
      roomId: 1,
      userId: 1,
      title: 'Check',
      date: val.date,
      start: val.start,
      end: val.end
    });

    if (ruleErr) {
      this.validationError.set(ruleErr);
      this.searched.set(false);
      return;
    }

    this.validationError.set('');
    const reqStart = this.bookingService.toMinutes(val.start);
    const reqEnd = this.bookingService.toMinutes(val.end);

    forkJoin({
      rooms: this.roomService.getRooms(),
      bookings: this.bookingService.getBookingsByDate(val.date)
    }).subscribe(({ rooms, bookings }) => {
      const freeAndBigEnough = rooms.filter(room => {
        if (!room.active || room.capacity < val.attendees) return false;
        const roomBookings = bookings.filter(b => Number(b.roomId) === Number(room.id));
        const hasOverlap = roomBookings.some(b => {
          const bStart = this.bookingService.toMinutes(b.start);
          const bEnd = this.bookingService.toMinutes(b.end);
          return reqStart < bEnd && reqEnd > bStart;
        });
        return !hasOverlap;
      });

      this.availableRooms.set(freeAndBigEnough);
      this.searched.set(true);
    });
  }

  bookThisRoom(roomId: number): void {
    const { date, start, end } = this.searchForm.getRawValue();
    this.router.navigate(['/book'], { queryParams: { roomId, date, start, end } });
  }
}