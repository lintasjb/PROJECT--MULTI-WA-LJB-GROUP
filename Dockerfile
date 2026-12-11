# Stage 1: Build React Frontend
FROM node:24-slim AS builder
WORKDIR /app

COPY package*.json ./
COPY client/package*.json ./client/
RUN npm --prefix client install --no-audit --no-fund

COPY client ./client
RUN npm --prefix client run build

# Stage 2: Production 24/7 Runtime
FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV TZ=Asia/Jakarta
ENV DATA_DIR=/app/data
ENV SESSIONS_DIR=/app/sessions

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    tzdata \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY server ./server
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/data /app/sessions \
    && chown -R node:node /app/data /app/sessions /app

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
