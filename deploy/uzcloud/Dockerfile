# syntax=docker/dockerfile:1.7
# 🐳 UniStay — UZCLOUD uchun ilova obrazi (Next.js server + migratsiya + navbat ishchisi + foydalanuvchi skripti).
# Yig'ish konteksti — repozitoriy ildizi (eski taqdimotlar studyquest/public/legacy ga yig'ish paytida ko'chiriladi):
#   docker compose -f deploy/uzcloud/compose.yaml build
# Obraz mustaqil rejim uchun yig'iladi (UNISTAY_BACKEND=postgres): Firebase va Vercel kalitlari kerak emas.

FROM node:22-bookworm-slim AS build
WORKDIR /src
ENV NEXT_TELEMETRY_DISABLED=1
COPY studyquest/package.json studyquest/package-lock.json studyquest/
RUN cd studyquest && npm ci --no-audit --no-fund
COPY . .
ENV UNISTAY_BACKEND=postgres NEXT_OUTPUT=standalone NODE_ENV=production
RUN cd studyquest && npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 UNISTAY_BACKEND=postgres \
    HOSTNAME=0.0.0.0 PORT=3000 UNISTAY_FILES_DIR=/data/files
WORKDIR /app
COPY --from=build --chown=node:node /src/studyquest/.next/standalone ./
COPY --from=build --chown=node:node /src/studyquest/.next/static ./.next/static
COPY --from=build --chown=node:node /src/studyquest/public ./public
COPY --from=build --chown=node:node /src/studyquest/db ./db
COPY --from=build --chown=node:node /src/studyquest/scripts/unistay-migrate.mjs /src/studyquest/scripts/unistay-worker.mjs /src/studyquest/scripts/unistay-user.mjs /src/studyquest/scripts/unistay-backup.mjs /src/studyquest/scripts/unistay-files.mjs /src/studyquest/scripts/unistay-import-open.mjs ./scripts/
RUN mkdir -p /data/files /data/backups /data/backups-copy \
 && chown node:node /data/files /data/backups /data/backups-copy \
 && chmod 700 /data/files /data/backups /data/backups-copy
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
