import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

// Nginx sirve el mismo HTML para las rutas de la SPA. El router inserta aquí la pantalla correspondiente.
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet></router-outlet>`
})
export class AppComponent {}
