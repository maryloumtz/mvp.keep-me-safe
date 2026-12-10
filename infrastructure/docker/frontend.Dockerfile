FROM node:26.14.0-bookworm-slim AS build
WORKDIR /app
ENV NG_CLI_ANALYTICS=false
COPY frontend/package*.json ./
RUN npm ci --no-fund
COPY frontend/ ./
ARG FRONTEND_CONFIGURATION=production
RUN npm run build -- --configuration=${FRONTEND_CONFIGURATION}

FROM nginx:1.30-alpine
COPY infrastructure/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80
