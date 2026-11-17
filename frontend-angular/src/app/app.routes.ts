import { Routes } from '@angular/router';
import { LoginComponent } from './features/login.component';
import { DashboardComponent } from './features/dashboard.component';
import { RecordsComponent } from './features/records.component';
import { RulesComponent } from './features/rules.component';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'records', component: RecordsComponent, canActivate: [authGuard] },
  { path: 'rules', component: RulesComponent, canActivate: [authGuard] },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: 'dashboard' }
];
