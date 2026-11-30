# Etapa 1: Build de la SPA en Angular
FROM node:20-alpine AS build
WORKDIR /app
# El manifiesto se copia primero para reutilizar la instalación al editar el código.
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Etapa 2: Servidor Nginx de producción ligero y seguro
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
# La imagen final contiene los recursos estáticos generados y Nginx los sirve directamente.
COPY --from=build /app/dist/frontend-angular/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
