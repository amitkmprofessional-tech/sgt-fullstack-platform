# Temporary portfolio demo

The public URL comes from Cloudflare Pages. The Pages Function proxies browser requests under `/api` to an HTTPS Express origin. This keeps the admin session on the site's hostname. Do not put database URLs or signing keys in Pages or Vite.

## Cloudflare Pages

1. In Workers & Pages, create a Pages project from the GitHub repository. Select branch `main` and root directory `frontend`.
2. Set build command `npm run build`, output directory `dist` and Node version `22.19.0` via `NODE_VERSION`. Leave `VITE_API_BASE_URL` unset. Deploy to obtain the assigned HTTPS `pages.dev` origin.
3. Until the API origin is configured, API requests intentionally return 503. Keep preview deployments disconnected from the demo backend.

## Optional temporary Render API and database

Use only synthetic demo information. The free database expires after 30 days. Do not connect an existing database. The service automatically applies committed migrations and inserts six samples if the new catalogue is empty. Repeated starts also seed a completely empty catalogue.

1. In Render, choose New Blueprint from this repository. Check that the proposed web service and new PostgreSQL database are both free. Set `FRONTEND_ORIGIN` to the exact Pages HTTPS origin without a trailing slash. Review the plan before applying.
2. Verify the Render service's `/api/ready` and `/api/products`. A cold start can take time. The template disables automatic service deploys.
3. On Pages, set the **production** Functions environment variable `API_ORIGIN` to the Render HTTPS origin, without a trailing slash or `/api`. Redeploy Pages. Never copy local environment files into either provider.
4. Check the Pages URL at `/`, `/api/ready`, `/api/products` and `/admin/login`. Unauthenticated `/api/admin/auth/me` should return 401. Test only with synthetic records.

A fresh database has no admin. The free Render service lacks interactive shell access and the database blocks external connections. Plan a secure private bootstrap before using the dashboard. No account or password is provisioned automatically. Proxy trust remains disabled, so clients may share rate limits. Do not use this setup for real customer intake.

## Later domain change

Attach the purchased domain to the Pages project. After HTTPS is active, update Express `FRONTEND_ORIGIN` to that exact origin and redeploy the API. Sign in again on the new hostname. The browser API base stays `/api`.
