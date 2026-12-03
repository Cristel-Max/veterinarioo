import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AppShellComponent } from './app-shell.component';
import { AccessDeniedComponent } from './features/errors/access-denied.component';
import { NotFoundComponent } from './features/errors/not-found.component';
import { PublicHomeComponent } from './features/public/public-home.component';
import { ServiceDetailComponent } from './features/public/service-detail.component';
import { AuthGuard } from './guards/auth.guard';
import { LoginGuard } from './guards/login.guard';
import { RoleGuard } from './guards/role.guard';

/**
 * Mapa de rutas
 *  Públicas:    /  ·  /servicios/:slug  ·  /acceso (solo sin sesión: LoginGuard)
 *  Protegidas:  /app/** (AuthGuard) con lazy loading por módulo funcional
 *  Por rol:     /app carga un panel distinto según el rol (canMatch + RoleGuard);
 *               /app/usuarios exige rol Administrador (RoleGuard)
 *  Errores:     /app/acceso-denegado  ·  cualquier otra ruta → NotFoundComponent (404)
 */
const routes: Routes = [
  { path: '', component: PublicHomeComponent, pathMatch: 'full' },
  { path: 'servicios/:slug', component: ServiceDetailComponent },
  { path: 'acceso', canActivate: [LoginGuard], loadChildren: () => import('./features/auth/auth.module').then(module => module.AuthModule) },
  {
    path: 'app', component: AppShellComponent, canActivate: [AuthGuard], canActivateChild: [AuthGuard],
    children: [
      {
        path: '', pathMatch: 'full', canMatch: [RoleGuard], data: { roles: ['Administrador'] },
        loadComponent: () => import('./features/dashboard/admin-panel.component').then(module => module.AdminPanelComponent)
      },
      {
        path: '', pathMatch: 'full', canMatch: [RoleGuard], data: { roles: ['Veterinario'] },
        loadComponent: () => import('./features/dashboard/vet-panel.component').then(module => module.VetPanelComponent)
      },
      {
        path: '', pathMatch: 'full', canMatch: [RoleGuard], data: { roles: ['Cliente'] },
        loadComponent: () => import('./features/dashboard/client-panel.component').then(module => module.ClientPanelComponent)
      },
      { path: 'mascotas', loadChildren: () => import('./features/pets/pets.module').then(module => module.PetsModule) },
      { path: 'citas', loadChildren: () => import('./features/appointments/appointments.module').then(module => module.AppointmentsModule) },
      { path: 'historial', loadChildren: () => import('./features/history/history.module').then(module => module.HistoryModule) },
      { path: 'perfil', loadChildren: () => import('./features/profile/profile.module').then(module => module.ProfileModule) },
      {
        path: 'usuarios', canActivate: [RoleGuard], data: { roles: ['Administrador'] },
        loadChildren: () => import('./features/users/users.module').then(module => module.UsersModule)
      },
      {
        path: 'personalizar-web', canActivate: [RoleGuard], data: { roles: ['Administrador'] },
        loadChildren: () => import('./features/site-editor/site-editor.module').then(module => module.SiteEditorModule)
      },
      { path: 'acceso-denegado', component: AccessDeniedComponent },
      { path: '**', component: NotFoundComponent }
    ]
  },
  { path: '**', component: NotFoundComponent }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })],
  exports: [RouterModule]
})
export class AppRoutingModule {}
