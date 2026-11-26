import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RoomService } from '../../services/room.service';
import { AuthService } from '../../core/auth.service';
import { Room } from '../../models/booking.models';

@Component({
  selector: 'app-rooms',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-header">
      <h2>Meeting Rooms</h2>
      @if (auth.isAdmin()) {
        <button class="btn-primary" (click)="openAdd()">+ Add Room</button>
      }
    </div>

    @if (showForm() && auth.isAdmin()) {
      <div class="card form-panel">
        <h3>{{ editingId() ? 'Edit Room' : 'Add New Room' }}</h3>
        <form [formGroup]="roomForm" (ngSubmit)="saveRoom()">
          <div class="grid-3">
            <div>
              <label>Room Name</label>
              <input formControlName="name" placeholder="e.g., Shivalik" />
            </div>
            <div>
              <label>Capacity</label>
              <input type="number" formControlName="capacity" min="1" />
            </div>
            <div>
              <label>Floor</label>
              <input type="number" formControlName="floor" />
            </div>
          </div>
          <label>Equipment (comma-separated)</label>
          <input formControlName="equipmentText" placeholder="Projector, Whiteboard, TV" />
          <div class="actions">
            <button type="submit" class="btn-primary" [disabled]="roomForm.invalid">Save Room</button>
            <button type="button" class="btn-secondary" (click)="showForm.set(false)">Cancel</button>
          </div>
        </form>
      </div>
    }

    <div class="room-grid">
      @for (room of rooms(); track room.id) {
        <div class="card room-card" [class.inactive]="!room.active">
          <div class="card-top">
            <h3>{{ room.name }}</h3>
            <span class="badge" [class.badge-active]="room.active">
              {{ room.active ? 'Active' : 'Inactive' }}
            </span>
          </div>
          <p><strong>Floor:</strong> {{ room.floor }} &nbsp;|&nbsp; <strong>Capacity:</strong> {{ room.capacity }} people</p>
          <div class="tags">
            @for (eq of room.equipment; track eq) {
              <span class="tag">{{ eq }}</span>
            }
          </div>
          @if (auth.isAdmin()) {
            <div class="card-actions">
              <button class="btn-sm" (click)="editRoom(room)">Edit</button>
              <button class="btn-sm btn-warn" (click)="toggleActive(room)">
                {{ room.active ? 'Deactivate' : 'Activate' }}
              </button>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class RoomsComponent implements OnInit {
  private roomService = inject(RoomService);
  private fb = inject(FormBuilder);
  auth = inject(AuthService);

  rooms = signal<Room[]>([]);
  showForm = signal(false);
  editingId = signal<number | null>(null);

  roomForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    capacity: [4, [Validators.required, Validators.min(1)]],
    floor: [1, Validators.required],
    equipmentText: ['']
  });

  ngOnInit(): void {
    this.loadRooms();
  }

  loadRooms(): void {
    this.roomService.getRooms().subscribe(list => this.rooms.set(list));
  }

  openAdd(): void {
    this.editingId.set(null);
    this.roomForm.reset({ name: '', capacity: 4, floor: 1, equipmentText: '' });
    this.showForm.set(true);
  }

  editRoom(room: Room): void {
    this.editingId.set(room.id);
    this.roomForm.patchValue({
      name: room.name,
      capacity: room.capacity,
      floor: room.floor,
      equipmentText: room.equipment.join(', ')
    });
    this.showForm.set(true);
  }

  saveRoom(): void {
    if (this.roomForm.invalid) return;
    const raw = this.roomForm.getRawValue();
    const payload = {
      name: raw.name.trim(),
      capacity: Number(raw.capacity),
      floor: Number(raw.floor),
      equipment: raw.equipmentText.split(',').map(s => s.trim()).filter(Boolean),
      active: true
    };

    const id = this.editingId();
    const req$ = id ? this.roomService.updateRoom(id, payload) : this.roomService.addRoom(payload);
    req$.subscribe(() => {
      this.showForm.set(false);
      this.loadRooms();
    });
  }

  toggleActive(room: Room): void {
    this.roomService.updateRoom(room.id, { active: !room.active }).subscribe(() => this.loadRooms());
  }
}