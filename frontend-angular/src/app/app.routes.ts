import { Routes } from '@angular/router';
import { LoginComponent } from './features/login.component';
import { DashboardComponent } from './features/dashboard.component';
import { RecordsComponent } from './features/records.component';
import { RulesComponent } from './features/rules.component';
import { DatabaseAdminComponent } from './features/database-admin.component';
import { authGuard } from './core/auth.guard';
import { adminGuard } from './core/admin.guard';

// El acceso general pasa por authGuard. La pantalla de administración también exige adminGuard.
// Las herramientas independientes se importan cuando el usuario entra, para reducir el arranque inicial.
export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'records', component: RecordsComponent, canActivate: [authGuard] },
  { path: 'rules', component: RulesComponent, canActivate: [authGuard] },
  {
    path: 'modelos-ia',
    canActivate: [authGuard],
    loadComponent: () => import('./features/model-ranking.component').then(module => module.ModelRankingComponent)
  },
  {
    path: 'viajes',
    canActivate: [authGuard],
    loadComponent: () => import('./features/hotel-search.component').then(module => module.HotelSearchComponent)
  },
  { path: 'database', component: DatabaseAdminComponent, canActivate: [authGuard, adminGuard] },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: 'dashboard' }
];
