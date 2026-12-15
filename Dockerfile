FROM node:22-slim AS site
WORKDIR /site
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt && useradd --create-home studium
COPY backend ./backend
COPY --from=site /site/dist ./frontend/dist
RUN mkdir /data && chown studium /data
USER studium
ENV PORT=8000 DB_PATH=/data/app.db
CMD ["sh", "-c", "cd backend && uvicorn main:app --host 0.0.0.0 --port ${PORT}"]
