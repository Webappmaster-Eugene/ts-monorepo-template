FROM node:24-bookworm-slim AS build
WORKDIR /workspace
ENV TURBO_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10.34.10
COPY . .
RUN pnpm install --frozen-lockfile && pnpm turbo run build --filter=api... && pnpm --filter api deploy --legacy --prod /runtime

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /runtime/ ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
