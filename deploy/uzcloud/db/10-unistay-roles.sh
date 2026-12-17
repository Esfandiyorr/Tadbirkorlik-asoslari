#!/bin/sh
# 🔐 UniStay bazasi rollari — faqat bo'sh bazani birinchi marta yaratishda (postgres obrazining
# /docker-entrypoint-initdb.d bosqichi) superfoydalanuvchi nomidan bir marta bajariladi.
#   unistay_owner — jadvallar egasi, faqat migratsiya uchun (scripts/unistay-migrate.mjs);
#   unistay_app   — ilova: faqat SELECT/INSERT/UPDATE/DELETE, jadval yaratish va o'chirish huquqi yo'q.
# Parollar muhitdan keladi (.env), bu faylda saqlanmaydi.
set -eu
: "${UNISTAY_OWNER_PASSWORD:?UNISTAY_OWNER_PASSWORD berilmagan}"
: "${UNISTAY_APP_PASSWORD:?UNISTAY_APP_PASSWORD berilmagan}"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v db="$POSTGRES_DB" -v owner_pw="$UNISTAY_OWNER_PASSWORD" -v app_pw="$UNISTAY_APP_PASSWORD" <<'SQL'
create role unistay_owner login password :'owner_pw';
create role unistay_app login password :'app_pw';
alter role unistay_app set statement_timeout = '15s';
alter role unistay_app set idle_in_transaction_session_timeout = '30s';
alter role unistay_app connection limit 40;

revoke all on database :"db" from public;
grant connect, temporary on database :"db" to unistay_owner;
grant connect on database :"db" to unistay_app;

alter schema public owner to unistay_owner;
revoke all on schema public from public;
grant usage on schema public to unistay_app;

alter default privileges for role unistay_owner in schema public
  grant select, insert, update, delete on tables to unistay_app;
alter default privileges for role unistay_owner in schema public
  grant usage, select on sequences to unistay_app;
SQL
