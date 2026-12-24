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

## Deploy to Render

The root `render.yaml` defines the Vite static site and Express API as a single Render Blueprint. In Render, create a new Blueprint from this repository and provide the secret values it requests:

- `MONGO_URI`: a MongoDB Atlas connection string reachable from Render.
- `OPENROUTER_API_KEY` and Razorpay values as needed by those features.

The Blueprint connects the static site and API host settings, builds the React app, and configures `/health` for the API. Firebase setup is deferred, so Google sign-in will not work in production until Firebase Admin credentials and the Google OAuth client ID are added to Render. After Firebase is configured, add the deployed site hostname to Firebase Authentication's authorized domains and add the website origin to the Google/Firebase OAuth authorized origins where requested.
