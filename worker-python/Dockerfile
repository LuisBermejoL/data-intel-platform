FROM python:3.12-slim

# Crear usuario sin privilegios de root para ejecución segura
RUN groupadd -r appuser && useradd -r -g appuser appuser

WORKDIR /app

# Instalar dependencias
# Copiar primero la lista permite reutilizar las dependencias al cambiar el código Python.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar código fuente
COPY . .

# Asignar propiedad y cambiar a usuario no-root
RUN chown -R appuser:appuser /app
USER appuser

# Buffer de salida desactivado para logs en tiempo real
ENV PYTHONUNBUFFERED=1

CMD ["python", "main.py"]
