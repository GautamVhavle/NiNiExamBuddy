FROM node:24-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY shared ./shared

ENV PORT=8080
EXPOSE 8080
USER node

CMD ["node", "server/run.ts"]
