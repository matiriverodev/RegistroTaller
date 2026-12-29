#!/usr/bin/env bash
set -euo pipefail
temporal=$(mktemp -d)

export E2E_PROJECT="taller-e2e-$(node -p 'crypto.randomUUID().slice(0, 12).replace("-", "")')"
mkdir "$temporal/supabase"
cp -R supabase/{migrations,seed.sql,tests} "$temporal/supabase/"
sed -e "s/\"RegistroTaller\"/\"$E2E_PROJECT\"/" -e 's/5432\([0-9]\)/5632\1/g' -e 's/8083/8183/g' -e 's/:3000/:3199/g' supabase/config.jsonc > "$temporal/supabase/config.jsonc"
grep -Fq "\"project_id\": \"$E2E_PROJECT\"" "$temporal/supabase/config.jsonc" || exit 1
localdb() {
  supabase --workdir "$temporal" "$@"
}
trap 'localdb stop --no-backup; rm -rf "$temporal"' EXIT
localdb start -x studio,postgres-meta,analytics,vector,realtime,edge-runtime >/dev/null
localdb test db
localdb db reset --no-seed >/dev/null
localdb test db
variables=$(localdb status -o env)
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:56321
export NEXT_PUBLIC_APP_URL=http://127.0.0.1:3199
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$(echo "$variables" | sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p')
SUPABASE_SECRET_KEY=$(echo "$variables" | sed -n 's/^SECRET_KEY="\(.*\)"$/\1/p')
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY
: "${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:?}" "${SUPABASE_SECRET_KEY:?}"
TZ=UTC next build
TZ=UTC playwright test "$@"
