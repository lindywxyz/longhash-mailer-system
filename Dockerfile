FROM node:20-alpine AS base
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN npm run build
RUN mkdir -p /app/data
ENV NODE_ENV=production
ENV DATABASE_PATH=/app/data/mailer.db
ENV PORT=3000
EXPOSE 3000
CMD ["npm", "start"]
