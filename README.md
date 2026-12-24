# AI Interview Platform

AI Interview Platform is a React website with an Express API and MongoDB-backed accounts and interview workflows. The client also includes Capacitor Android and iOS projects.

## Project structure

- `client/` — React + Vite website and Capacitor mobile projects
- `server/` — Express API and MongoDB integration

## Run locally

1. Install dependencies in `client/` and `server/` with `npm install`.
2. Copy each `.env.example` to `.env` and fill in the required local settings.
3. Start the API from `server/` with `npm run dev`.
4. Start the website from `client/` with `npm run dev`.

See `client/MOBILE_SETUP.md` for Android/iOS configuration and build instructions.

## Deploy one Render Web Service

The Express server serves both the built React website and the API from one Render Web Service. Create **New → Web Service** from this repository, set the root directory to `.`, and use:

- Build command: `npm ci --include=dev --prefix client && npm run build --prefix client && npm ci --prefix server`
- Start command: `npm start --prefix server`
- Health check path: `/health`

Set `MONGO_URI` to a MongoDB Atlas connection string reachable from Render. Set `NODE_ENV` to `production`; create a long random `JWT_SECRET`. `OPENROUTER_API_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET` are optional and enable their respective features. The project is pinned to Node 22.12 or newer, below Node 23.

The frontend uses same-origin API requests in production, so no separate static-site URL or CORS setting is needed. Firebase setup is deferred; users cannot sign in or use protected interview features until Firebase Admin credentials and the Google OAuth client ID are configured later.
