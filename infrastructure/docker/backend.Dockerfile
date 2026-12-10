FROM node:26.14.0-bookworm-slim AS build
WORKDIR /app
ENV SCARF_ANALYTICS=false
COPY backend/package*.json ./
RUN npm ci --no-fund
COPY backend/ ./
RUN npm run build

FROM node:26.14.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 SCARF_ANALYTICS=false
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-fund && npm cache clean --force
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
