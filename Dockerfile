FROM node:20-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci && npx playwright install --with-deps chromium

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8787
ENV DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 8787

CMD ["npm", "start"]
