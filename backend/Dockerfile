FROM node:26-alpine
RUN npm install -g pnpm@12.26.0
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm exec prisma generate && pnpm build \
 && mkdir -p uploads && chown -R node:node uploads

ENV NODE_ENV=production
USER node
EXPOSE 3000
# migration then start server
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/server.js"]