# Production recovery reference

Tested website commit: f03fab9824c1090c9304f583b584b284a56f9537.
Supabase function zfk-customer-requests-v2: deployed version 2, verify_jwt=false, custom internal key authentication required. Source archived unchanged. No secret values stored.
Database requires nullable UUID submission_id and unique index customer_requests_submission_id_unique.
Cloudflare Production secrets: TURNSTILE_SECRET_KEY (widget secret), RESEND_API_KEY (Resend sending key), ZFK_INTERNAL_API_KEY (shared with Supabase). Diagnostics retained.
Both forms tested in production; duplicate existing request after refresh produced one email and one database row. Outage simulation tested in Preview only.
