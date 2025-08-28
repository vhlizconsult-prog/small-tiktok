# Small TikTok (Azure Static Web Apps)

A minimal, scalable video-sharing demo built for coursework: creators upload videos; consumers browse, play, comment, and rate.

## Architecture
- **Frontend**: Static HTML/CSS/JS (Azure Static Web Apps Free plan).
- **Backend**: Azure Functions (Node.js) under `/api` proxied by SWA.
- **Storage**: Azure Blob Storage (`videos` and `thumbs` containers) + Azure Table Storage for metadata, comments, and ratings.
- **Auth & Roles**: SWA built-in auth (GitHub/Google) + manual role assignment of `creator` via SWA "Role Management".
- **Security**: Videos and thumbnails are **private**; short-lived SAS are generated per request.
- **Caching**: Static assets and thumbnails served with cache headers (see `staticwebapp.config.json`).

## Azure setup (once)
1. **Create a Storage Account** (General-purpose v2). In *Containers*, create `videos` and `thumbs` (both private). In *Tables*, no manual action; the app will create `Videos`, `Comments`, `Ratings` tables.
2. **Enable CORS on Blob service**: Allow your SWA origin (e.g., `https://<your-app>.azurestaticapps.net`) for `GET, PUT, HEAD` with headers `*`. Set max age to `3600`.
3. **Create a Static Web App (Free)** from your GitHub repo. Set *App location* to `/frontend` and *API location* to `/api`. (Or leave empty and it will deploy both folders.)
4. In SWA **Configuration → Environment variables** add:
   - `STORAGE_ACCOUNT_NAME` = your account name
   - `STORAGE_ACCOUNT_KEY` = your access key
   - `STORAGE_CONN` = full connection string (for Tables)
   - `VIDEOS_CONTAINER` = `videos`
   - `THUMBS_CONTAINER` = `thumbs`
   - *(optional)* auth secrets: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
5. **Assign roles**: SWA → *Role Management* → Invite/assign `creator` to selected accounts.
6. **Deploy**: Push this project to GitHub, connect repo to SWA, let it build.

## Local dev
You can run with SWA CLI or Functions Core Tools, but not required for coursework. Pushing to GitHub triggers SWA build/deploy.

## Notes
- Only MP4 (H.264/AAC) uploads are allowed to keep playback simple (no Azure Media Services).
- Thumbnails are captured client-side from the first frame and uploaded as JPEG.
- Video SAS are short-lived; do not share outside the app.
