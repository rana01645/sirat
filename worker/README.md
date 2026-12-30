# Family streak API

A Cloudflare Worker with a D1 database. The app works fully without it: the family card only
appears in builds made with `EXPO_PUBLIC_FAMILY_API` set.

Try it locally:

    cd worker
    npx wrangler d1 execute sirat --local --file schema.sql
    npx wrangler dev --port 8787 --var ALLOWED_ORIGIN:http://localhost:8081
    # in the project root, in another terminal
    EXPO_PUBLIC_FAMILY_API=http://localhost:8787/api npx expo start --web --clear

Put it live:

    npx wrangler login
    npx wrangler d1 create sirat          # put the id it prints into wrangler.toml
    npx wrangler d1 execute sirat --remote --file schema.sql
    # uncomment `routes` in wrangler.toml
    npx wrangler deploy
    # then, in the project root
    EXPO_PUBLIC_FAMILY_API=/api npm run build:web -- --clear   # or the old setting stays cached
