import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { DatabaseStats, ManagedUser } from '../core/models';

/**
 * Panel Integral de Gestión de Base de Datos y Usuarios.
 * Exclusivo para administradores del sistema (ROLE_ADMIN).
 * Permite:
 * 1. Gestión CRUD completa de usuarios (crear, listar, editar rol/estado/contraseña, eliminar).
 * 2. Telemetría de PostgreSQL (tamaño BD, tablas, índices GIN, tuplas vivas/muertas).
 * 3. Operaciones de mantenimiento (VACUUM ANALYZE y purga de registros huérfanos).
 */
@Component({
  selector: 'app-database-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderComponent],
  template: `
    <div class="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <app-header />

      <main class="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        <!-- Encabezado con pestañas de sección -->
        <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono">
                PANEL EXCLUSIVO ADMINISTRADOR
              </span>
              <span class="text-xs text-slate-400 font-mono">PostgreSQL 16 Engine</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
              Gestión de Base de Datos & Usuarios
            </h1>
            <p class="text-sm text-slate-400 mt-1">
              Administración de cuentas de usuario en base de datos, telemetría de almacenamiento y mantenimiento.
            </p>
          </div>

          <!-- Selector de Pestaña -->
          <div class="flex rounded-xl bg-slate-900 border border-slate-800 p-1.5 text-xs font-semibold">
            <button (click)="activeSection.set('users')"
                    class="px-4 py-2 rounded-lg transition flex items-center gap-2"
                    [ngClass]="activeSection() === 'users' ? 'bg-amber-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'">
              <span>👥</span>
              <span>Gestión de Usuarios ({{ users().length }})</span>
            </button>
            <button (click)="activeSection.set('database')"
                    class="px-4 py-2 rounded-lg transition flex items-center gap-2"
                    [ngClass]="activeSection() === 'database' ? 'bg-amber-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'">
              <span>⚙️</span>
              <span>Telemetría & Mantenimiento</span>
            </button>
          </div>
        </div>

        <!-- Mensajes de feedback -->
        @if (feedbackMessage()) {
          <div class="p-4 rounded-xl border bg-slate-900/80 backdrop-blur-sm"
               [ngClass]="feedbackSuccess() ? 'border-emerald-500/40 text-emerald-300' : 'border-rose-500/40 text-rose-300'">
            <div class="flex items-center justify-between font-medium text-sm">
              <div class="flex items-center gap-2">
                <span>{{ feedbackSuccess() ? '✓' : '⚠' }}</span>
                <span>{{ feedbackMessage() }}</span>
              </div>
              <button (click)="feedbackMessage.set(null)" class="text-xs opacity-70 hover:opacity-100">&times;</button>
            </div>
          </div>
        }

        <!-- ======================================================== -->
        <!-- SECCIÓN 1: GESTIÓN DE USUARIOS DE LA BASE DE DATOS      -->
        <!-- ======================================================== -->
        @if (activeSection() === 'users') {
          <div class="space-y-6">
            
            <!-- Barra superior: Conteo y botón Crear Usuario -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6">
              <div>
                <h2 class="text-lg font-bold text-white flex items-center gap-2">
                  <span>Cuentas de Usuario Registradas</span>
                </h2>
                <p class="text-xs text-slate-400 mt-1">
                  Gestiona las credenciales, roles de acceso (Administrador / Analista) y permisos de autenticación.
                </p>
              </div>
              <button (click)="openCreateModal()"
                      class="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-amber-600/20 transition flex items-center gap-2 whitespace-nowrap self-start sm:self-auto">
                <span>+</span>
                <span>Crear Nuevo Usuario</span>
              </button>
            </div>

            <!-- Tabla de Usuarios -->
            <div class="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
              <div class="overflow-x-auto">
                <table class="w-full text-left text-sm text-slate-300">
                  <thead class="bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800 font-semibold font-mono">
                    <tr>
                      <th class="px-6 py-4">Usuario</th>
                      <th class="px-6 py-4">Correo Electrónico</th>
                      <th class="px-6 py-4">Rol en Sistema</th>
                      <th class="px-6 py-4">Estado</th>
                      <th class="px-6 py-4">Fecha de Alta</th>
                      <th class="px-6 py-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/60 text-xs sm:text-sm">
                    @for (u of users(); track u.id) {
                      <tr class="hover:bg-slate-800/30 transition">
                        <td class="px-6 py-4 font-semibold text-white flex items-center gap-3">
                          <div class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs"
                               [ngClass]="u.role === 'ROLE_ADMIN' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'">
                            {{ u.username.slice(0, 2).toUpperCase() }}
                          </div>
                          <div>
                            <span class="block">{{ u.username }}</span>
                            @if (u.id === authService.currentUser()?.userId) {
                              <span class="text-[10px] text-amber-400 font-mono">(Tú - Sesión Activa)</span>
                            }
                          </div>
                        </td>
                        <td class="px-6 py-4 text-slate-300 font-mono text-xs">{{ u.email }}</td>
                        <td class="px-6 py-4">
                          <span class="text-xs px-2.5 py-1 rounded-md font-mono font-semibold"
                                [ngClass]="u.role === 'ROLE_ADMIN' ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30' : 'bg-sky-500/10 text-sky-300 border border-sky-500/30'">
                            {{ u.role }}
                          </span>
                        </td>
                        <td class="px-6 py-4">
                          @if (u.isEnabled) {
                            <span class="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                              <span class="w-2 h-2 rounded-full bg-emerald-400"></span> Habilitado
                            </span>
                          } @else {
                            <span class="inline-flex items-center gap-1.5 text-xs text-rose-400">
                              <span class="w-2 h-2 rounded-full bg-rose-400"></span> Deshabilitado
                            </span>
                          }
                        </td>
                        <td class="px-6 py-4 text-slate-400 font-mono text-xs">
                          {{ u.createdAt | date:'dd/MM/yyyy HH:mm' }}
                        </td>
                        <td class="px-6 py-4 text-right">
                          <div class="flex items-center justify-end gap-2">
                            <button (click)="openEditModal(u)"
                                    class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                              Editar
                            </button>
                            <button (click)="deleteUser(u)"
                                    [disabled]="u.id === authService.currentUser()?.userId || u.username === 'admin'"
                                    class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 disabled:opacity-30 disabled:cursor-not-allowed transition">
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="6" class="px-6 py-8 text-center text-slate-500">
                          @switch (usersState()) {
                            @case ('loading') { Cargando usuarios de la base de datos… }
                            @case ('error') { No se pudieron cargar los usuarios. }
                            @default { No hay usuarios registrados. }
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        }

        <!-- ======================================================== -->
        <!-- SECCIÓN 2: TELEMETRÍA Y MANTENIMIENTO DE BASE DE DATOS   -->
        <!-- ======================================================== -->
        @if (activeSection() === 'database') {
          <div class="space-y-6">
            
            <div class="flex items-center justify-between">
              <span class="text-xs text-slate-400 font-mono">Motor: {{ stats()?.postgresVersion }}</span>
              <div class="flex items-center gap-3">
                <button (click)="loadStats()"
                        [disabled]="isLoading()"
                        class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5" [class.animate-spin]="isLoading()" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refrescar Telemetría
                </button>
                <button (click)="runVacuum()"
                        [disabled]="isExecutingMaintenance()"
                        class="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold shadow-md transition flex items-center gap-1.5">
                  <span>🧹</span>
                  <span>Ejecutar VACUUM ANALYZE</span>
                </button>
              </div>
            </div>

            @if (stats(); as s) {
              <!-- Tarjetas de métricas de BD -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div class="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6">
                  <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">Tamaño de BD en Disco</div>
                  <div class="text-3xl font-extrabold text-amber-400 font-mono">{{ s.databaseSize }}</div>
                  <div class="text-xs text-slate-500 mt-2">Tablas relacionales, TOAST e índices GIN</div>
                </div>

                <div class="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6">
                  <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">Conexiones Activas</div>
                  <div class="text-3xl font-extrabold text-sky-400 font-mono">{{ s.activeConnections }}</div>
                  <div class="text-xs text-slate-500 mt-2">Pool de conexiones HikariCP</div>
                </div>

                <div class="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6">
                  <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">Tablas Monitoreadas</div>
                  <div class="text-3xl font-extrabold text-emerald-400 font-mono">{{ s.tables.length }}</div>
                  <div class="text-xs text-slate-500 mt-2">processed_records, raw_items, sources, users</div>
                </div>
              </div>

              <!-- Desglose de tablas -->
              <div class="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
                <div class="px-6 py-4 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between">
                  <h2 class="text-sm font-bold text-white flex items-center gap-2">
                    <span>📊</span> Estadísticas de Tablas e Índices GIN
                  </h2>
                  <span class="text-xs text-slate-400 font-mono">pg_stat_user_tables</span>
                </div>

                <div class="overflow-x-auto">
                  <table class="w-full text-left text-sm text-slate-300">
                    <thead class="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800 font-semibold font-mono">
                      <tr>
                        <th class="px-6 py-3.5">Tabla</th>
                        <th class="px-6 py-3.5 text-right">Filas Vivas</th>
                        <th class="px-6 py-3.5 text-right">Filas Muertas</th>
                        <th class="px-6 py-3.5 text-right">Datos</th>
                        <th class="px-6 py-3.5 text-right">Índices</th>
                        <th class="px-6 py-3.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800/60 font-mono text-xs">
                      @for (t of s.tables; track t.table_name) {
                        <tr class="hover:bg-slate-800/30 transition">
                          <td class="px-6 py-3.5 font-semibold text-white flex items-center gap-2">
                            <span class="w-2 h-2 rounded-full bg-sky-400"></span>
                            {{ t.table_name }}
                          </td>
                          <td class="px-6 py-3.5 text-right text-emerald-400 font-bold">{{ t.live_tuples }}</td>
                          <td class="px-6 py-3.5 text-right text-slate-400">{{ t.dead_tuples }}</td>
                          <td class="px-6 py-3.5 text-right text-slate-300">{{ t.data_size }}</td>
                          <td class="px-6 py-3.5 text-right text-amber-400">{{ t.index_size }}</td>
                          <td class="px-6 py-3.5 text-right font-bold text-white">{{ t.total_size }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Purgado de huérfanos -->
              <div class="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h3 class="text-sm font-bold text-white flex items-center gap-2">
                      <span>🗑️</span> Purgado de Descargas Brutas Huérfanas (raw_items)
                    </h3>
                    <p class="text-xs text-slate-400 mt-1 max-w-2xl">
                      Elimina descargas de la tabla <code class="text-sky-400 font-mono">raw_items</code> que ya fueron descartadas por pre-filtrado y no están vinculadas a un análisis.
                    </p>
                  </div>
                  <button (click)="cleanupOrphans()"
                          [disabled]="isExecutingMaintenance()"
                          class="px-4 py-2 bg-rose-600/80 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold transition border border-rose-500/30 whitespace-nowrap">
                    Limpiar Huérfanos (Conservar 100)
                  </button>
                </div>
              </div>
            }
          </div>
        }

        <!-- ======================================================== -->
        <!-- MODAL: CREAR / EDITAR USUARIO                           -->
        <!-- ======================================================== -->
        @if (showUserModal()) {
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
            <div class="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-5">
              
              <div class="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 class="text-lg font-bold text-white">
                  {{ isEditing() ? 'Editar Usuario de Base de Datos' : 'Crear Nuevo Usuario' }}
                </h3>
                <button (click)="closeUserModal()" class="text-slate-400 hover:text-white text-lg font-bold">&times;</button>
              </div>

              <form (ngSubmit)="saveUser()" class="space-y-4 text-xs">
                <div>
                  <label class="block font-semibold text-slate-300 mb-1">Nombre de Usuario</label>
                  <input type="text" [(ngModel)]="userForm.username" name="uName" required
                         class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-amber-500">
                </div>

                <div>
                  <label class="block font-semibold text-slate-300 mb-1">Correo Electrónico</label>
                  <input type="email" [(ngModel)]="userForm.email" name="uEmail" required
                         class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-amber-500">
                </div>

                <div>
                  <label class="block font-semibold text-slate-300 mb-1">
                    {{ isEditing() ? 'Nueva Contraseña (dejar en blanco para no cambiar)' : 'Contraseña' }}
                  </label>
                  <input type="password" [(ngModel)]="userForm.password" name="uPass" [required]="!isEditing()"
                         placeholder="Mínimo 8 caracteres"
                         class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-amber-500">
                </div>

                <div>
                  <label class="block font-semibold text-slate-300 mb-1">Rol de Acceso</label>
                  <select [(ngModel)]="userForm.role" name="uRole"
                          class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-amber-500">
                    <option value="ROLE_ANALYST">ROLE_ANALYST (Usuario Normal - Solo lectura y privado)</option>
                    <option value="ROLE_ADMIN">ROLE_ADMIN (Administrador Completo)</option>
                  </select>
                </div>

                <div class="flex items-center gap-2 pt-2">
                  <input type="checkbox" id="uEnabled" [(ngModel)]="userForm.isEnabled" name="uEnabled"
                         class="rounded bg-slate-950 border-slate-700 text-amber-600 focus:ring-amber-500">
                  <label for="uEnabled" class="text-slate-300 font-semibold cursor-pointer">Cuenta Activa / Habilitada</label>
                </div>

                <div class="flex justify-end gap-3 pt-4 border-t border-slate-800">
                  <button type="button" (click)="closeUserModal()"
                          class="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition">
                    Cancelar
                  </button>
                  <button type="submit" [disabled]="isSubmittingUser()"
                          class="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold transition">
                    {{ isSubmittingUser() ? 'Guardando...' : (isEditing() ? 'Actualizar Usuario' : 'Crear Usuario') }}
                  </button>
                </div>
              </form>

            </div>
          </div>
        }

      </main>
    </div>
  `
})
export class DatabaseAdminComponent implements OnInit {
  private api = inject(ApiService);
  public authService = inject(AuthService);

  activeSection = signal<'users' | 'database'>('users');
  users = signal<ManagedUser[]>([]);
  // Una lista vacía puede ser una respuesta válida o un error. La tabla distingue esos estados de la espera.
  usersState = signal<'loading' | 'ready' | 'error'>('loading');
  stats = signal<DatabaseStats | null>(null);

  isLoading = signal<boolean>(false);
  isExecutingMaintenance = signal<boolean>(false);
  isSubmittingUser = signal<boolean>(false);

  feedbackMessage = signal<string | null>(null);
  feedbackSuccess = signal<boolean>(true);

  // Estado del Modal de Usuarios
  showUserModal = signal<boolean>(false);
  isEditing = signal<boolean>(false);
  editingUserId: string | null = null;

  userForm = {
    username: '',
    email: '',
    password: '',
    role: 'ROLE_ANALYST' as 'ROLE_ADMIN' | 'ROLE_ANALYST',
    isEnabled: true
  };

  // La lista de usuarios y la telemetría se piden en paralelo porque ambas consultas son independientes.
  ngOnInit(): void {
    this.loadUsers();
    this.loadStats();
  }

  // La lista se sustituye cuando llega la respuesta. Un fallo conserva la información que ya estaba visible.
  loadUsers(): void {
    this.usersState.set('loading');
    this.api.getDatabaseUsers().subscribe({
      next: (list) => {
        this.users.set(list);
        this.usersState.set('ready');
      },
      error: (err) => {
        this.usersState.set('error');
        this.feedbackSuccess.set(false);
        this.feedbackMessage.set('Error cargando usuarios: ' + (err.error?.message || err.message));
      }
    });
  }

  // La carga de estadísticas tiene su propio indicador y actualiza el panel de mantenimiento.
  loadStats(): void {
    this.isLoading.set(true);
    this.api.getDatabaseStats().subscribe({
      next: (data) => {
        this.stats.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.feedbackSuccess.set(false);
        this.feedbackMessage.set('Error obteniendo telemetría: ' + (err.error?.message || err.message));
      }
    });
  }

  // La creación empieza con un formulario limpio y el rol de analista seleccionado.
  openCreateModal(): void {
    this.isEditing.set(false);
    this.editingUserId = null;
    this.userForm = {
      username: '',
      email: '',
      password: '',
      role: 'ROLE_ANALYST',
      isEnabled: true
    };
    this.showUserModal.set(true);
  }

  // Se copian los datos editables. La contraseña se deja vacía y se conserva si no hay una nueva.
  openEditModal(user: ManagedUser): void {
    this.isEditing.set(true);
    this.editingUserId = user.id;
    this.userForm = {
      username: user.username,
      email: user.email,
      password: '',
      role: user.role,
      isEnabled: user.isEnabled
    };
    this.showUserModal.set(true);
  }

  // El cierre retira el formulario. Abrirlo de nuevo inicializa los datos según la operación.
  closeUserModal(): void {
    this.showUserModal.set(false);
  }

  // El mismo formulario decide entre alta y actualización según editingUserId y el modo del modal.
  saveUser(): void {
    if (!this.userForm.username || !this.userForm.email) return;

    this.isSubmittingUser.set(true);

    if (this.isEditing() && this.editingUserId) {
      this.api.updateDatabaseUser(this.editingUserId, {
        username: this.userForm.username,
        email: this.userForm.email,
        password: this.userForm.password || undefined,
        role: this.userForm.role,
        isEnabled: this.userForm.isEnabled
      }).subscribe({
        next: () => {
          this.isSubmittingUser.set(false);
          this.closeUserModal();
          this.feedbackSuccess.set(true);
          this.feedbackMessage.set('Usuario actualizado correctamente.');
          this.loadUsers();
        },
        error: (err) => {
          this.isSubmittingUser.set(false);
          this.feedbackSuccess.set(false);
          this.feedbackMessage.set('Error actualizando usuario: ' + (err.error?.message || err.message));
        }
      });
    } else {
      if (!this.userForm.password) {
        alert('La contraseña es obligatoria al crear un usuario');
        this.isSubmittingUser.set(false);
        return;
      }

      this.api.createDatabaseUser({
        username: this.userForm.username,
        email: this.userForm.email,
        password: this.userForm.password,
        role: this.userForm.role,
        isEnabled: this.userForm.isEnabled
      }).subscribe({
        next: () => {
          this.isSubmittingUser.set(false);
          this.closeUserModal();
          this.feedbackSuccess.set(true);
          this.feedbackMessage.set('Nuevo usuario creado exitosamente en la base de datos.');
          this.loadUsers();
        },
        error: (err) => {
          this.isSubmittingUser.set(false);
          this.feedbackSuccess.set(false);
          this.feedbackMessage.set('Error creando usuario: ' + (err.error?.message || err.message));
        }
      });
    }
  }

  // El borrado requiere confirmación en el navegador y las protecciones equivalentes del servidor.
  deleteUser(user: ManagedUser): void {
    if (!confirm(`¿Estás seguro de eliminar al usuario '${user.username}' de la base de datos?`)) {
      return;
    }

    this.api.deleteDatabaseUser(user.id).subscribe({
      next: (res) => {
        this.feedbackSuccess.set(true);
        this.feedbackMessage.set(res.message);
        this.loadUsers();
      },
      error: (err) => {
        this.feedbackSuccess.set(false);
        this.feedbackMessage.set('Error eliminando usuario: ' + (err.error?.message || err.message));
      }
    });
  }

  // El servidor ejecuta VACUUM ANALYZE. Después se consultan otra vez tamaños y contadores.
  runVacuum(): void {
    this.isExecutingMaintenance.set(true);
    this.feedbackMessage.set('Ejecutando VACUUM ANALYZE en PostgreSQL...');
    this.feedbackSuccess.set(true);

    this.api.runDatabaseVacuum().subscribe({
      next: (res) => {
        this.isExecutingMaintenance.set(false);
        this.feedbackSuccess.set(true);
        this.feedbackMessage.set(res.message);
        this.loadStats();
      },
      error: (err) => {
        this.isExecutingMaintenance.set(false);
        this.feedbackSuccess.set(false);
        this.feedbackMessage.set('Fallo ejecutando VACUUM: ' + (err.error?.message || err.message));
      }
    });
  }

  // La limpieza conserva las filas recientes y el contenido asociado a un documento procesado.
  cleanupOrphans(): void {
    if (!confirm('¿Deseas purgar descargas brutas no vinculadas para optimizar espacio?')) {
      return;
    }

    this.isExecutingMaintenance.set(true);
    this.api.cleanupOrphanRecords(100).subscribe({
      next: (res) => {
        this.isExecutingMaintenance.set(false);
        this.feedbackSuccess.set(true);
        this.feedbackMessage.set(res.message);
        this.loadStats();
      },
      error: (err) => {
        this.isExecutingMaintenance.set(false);
        this.feedbackSuccess.set(false);
        this.feedbackMessage.set('Error en limpieza: ' + (err.error?.message || err.message));
      }
    });
  }
}
