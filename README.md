# Business Management System: Frontend

React + TypeScript + Tailwind (Vite).

## Setup
1. `npm install`
2. `npm run dev` and open http://localhost:5173

In development, requests to `/api` are proxied to the backend on http://localhost:4000, so start the backend first.

## Production
1. Copy `.env.example` to `.env` and set `VITE_API_URL` to your deployed backend URL.
2. `npm run build` (output in `dist/`)
