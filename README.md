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
