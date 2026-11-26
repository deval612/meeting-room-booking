import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { LoginComponent } from './features/login/login.component';
import { RoomsComponent } from './features/rooms/rooms.component';
import { RoomFinderComponent } from './features/finder/room-finder.component';
import { BookingFormComponent } from './features/book/booking-form.component';
import { DayViewComponent } from './features/day-view/day-view.component';
import { MyBookingsComponent } from './features/my-bookings/my-bookings.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'rooms', component: RoomsComponent, canActivate: [authGuard] },
  { path: 'finder', component: RoomFinderComponent, canActivate: [authGuard] },
  { path: 'book', component: BookingFormComponent, canActivate: [authGuard] },
  { path: 'day-view', component: DayViewComponent, canActivate: [authGuard] },
  { path: 'my-bookings', component: MyBookingsComponent, canActivate: [authGuard] },
  { path: '', redirectTo: 'finder', pathMatch: 'full' },
  { path: '**', redirectTo: 'finder' }
];