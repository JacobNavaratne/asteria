FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY app.js ./
COPY src ./src
COPY assets ./assets
COPY scripts ./scripts
RUN mkdir -p /app/data
ENV ASTERIA_DB_PATH=/app/data/asteria.sqlite
ENV ASTERIA_DASHBOARD_PORT=3000
EXPOSE 3000
CMD ["node", "app.js"]
