import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RoomService } from '../../services/room.service';
import { BookingService } from '../../services/booking.service';
import { AuthService } from '../../core/auth.service';
import { Room } from '../../models/booking.models';

@Component({
  selector: 'app-booking-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="card form-card">
      <h2>Book a Meeting Room</h2>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>Meeting Title</label>
        <input formControlName="title" placeholder="e.g., Q4 Architecture Sync" />
        @if (form.controls.title.touched && form.controls.title.invalid) {
          <small class="err">Meeting title is required (min 3 characters).</small>
        }

        <label>Room</label>
        <select formControlName="roomId">
          <option [ngValue]="0" disabled>Select an active room</option>
          @for (r of activeRooms(); track r.id) {
            <option [ngValue]="r.id">{{ r.name }} (Floor {{ r.floor }}, Cap: {{ r.capacity }})</option>
          }
        </select>
        @if (form.controls.roomId.touched && form.controls.roomId.value === 0) {
          <small class="err">Please select a room.</small>
        }

        <div class="grid-3">
          <div>
            <label>Date</label>
            <input type="date" formControlName="date" [min]="today" />
            @if (form.controls.date.touched && form.controls.date.invalid) {
              <small class="err">Date is required.</small>
            }
          </div>
          <div>
            <label>Start Time (09:00–17:45)</label>
            <select formControlName="start">
              @for (t of timeOptions; track t) {
                @if (t !== '18:00') { <option [value]="t">{{ t }}</option> }
              }
            </select>
          </div>
          <div>
            <label>End Time (Max 4 hrs)</label>
            <select formControlName="end">
              @for (t of timeOptions; track t) {
                @if (t !== '09:00') { <option [value]="t">{{ t }}</option> }
              }
            </select>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="alert-error">{{ errorMessage() }}</div>
        }
        @if (successMessage()) {
          <div class="alert-success">{{ successMessage() }}</div>
        }

        <button type="submit" class="btn-primary" [disabled]="submitting()">
          {{ submitting() ? 'Checking Availability...' : 'Confirm Booking' }}
        </button>
      </form>
    </div>
  `
})
export class BookingFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private roomService = inject(RoomService);
  private bookingService = inject(BookingService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  today = new Date().toISOString().split('T')[0];
  timeOptions = this.bookingService.getTimeOptions();
  activeRooms = signal<Room[]>([]);
  submitting = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    roomId: [0, [Validators.required, Validators.min(1)]],
    date: [this.today, Validators.required],
    start: ['10:00', Validators.required],
    end: ['11:00', Validators.required]
  });

  ngOnInit(): void {
    this.roomService.getRooms().subscribe(rooms => {
      this.activeRooms.set(rooms.filter(r => r.active));
    });

    this.route.queryParams.subscribe(params => {
      if (params['roomId']) this.form.patchValue({ roomId: Number(params['roomId']) });
      if (params['date']) this.form.patchValue({ date: params['date'] });
      if (params['start']) this.form.patchValue({ start: params['start'] });
      if (params['end']) this.form.patchValue({ end: params['end'] });
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const user = this.auth.currentUser();
    if (!user) return;

    this.submitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    const raw = this.form.getRawValue();
    this.bookingService.createBooking({
      ...raw,
      userId: user.id
    }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.successMessage.set('Room booked successfully! Redirecting...');
        setTimeout(() => this.router.navigate(['/my-bookings']), 900);
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.errorMessage.set(err.message);
      }
    });
  }
}