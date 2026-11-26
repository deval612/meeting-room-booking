import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Room } from '../models/booking.models';

@Injectable({ providedIn: 'root' })
export class RoomService {
  private http = inject(HttpClient);
  private readonly API_URL = 'http://localhost:3000/rooms';

  getRooms(): Observable<Room[]> {
    return this.http.get<Room[]>(this.API_URL);
  }

  addRoom(room: Omit<Room, 'id'>): Observable<Room> {
    return this.http.post<Room>(this.API_URL, room);
  }

  updateRoom(id: number, changes: Partial<Room>): Observable<Room> {
    return this.http.patch<Room>(`${this.API_URL}/${id}`, changes);
  }
}