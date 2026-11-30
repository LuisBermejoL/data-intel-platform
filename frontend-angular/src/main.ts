import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// El arranque conecta el componente raíz con las rutas, los servicios HTTP y la detección de cambios.
bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
