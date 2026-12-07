FROM python:3.12-slim

WORKDIR /app

# Install backend dependencies first (better build caching)
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Copy the whole project (backend + ml + everything else not in .dockerignore)
COPY . .

WORKDIR /app/backend

# Railway provides $PORT
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
