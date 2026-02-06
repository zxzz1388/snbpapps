# Konsultasi SNBP

## Overview

This is a mobile-first application called "Aplikasi Konsultasi Jurusan SNBP — Bimbel Attin" built with Expo (React Native) and an Express.js backend. It helps Indonesian high school students evaluate their chances of being accepted into university programs through the SNBP (Seleksi Nasional Berdasarkan Prestasi) pathway.

The app follows a wizard/step-by-step flow:
1. **Login** — Hardcoded credentials (`attin` / `snbp2026`)
2. **Dashboard** — Central hub for navigation
3. **Upload** — Upload Excel file containing university program data (master data)
4. **Student Data** — Input student personal info (name, school, accreditation, etc.)
5. **Grades** — Input semester 1–5 grades per subject with average calculation
6. **Achievements** — Input student achievements/awards with levels and rankings
7. **Selection** — Choose up to 2 university program preferences from uploaded master data
8. **Analysis** — Calculate and display acceptance probability, with PDF export capability

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo / React Native)
- **Framework**: Expo SDK 54 with expo-router for file-based routing
- **Navigation**: Stack-based navigation defined in `app/_layout.tsx`, screens are individual files in `app/` directory
- **State Management**: React Context (`lib/consultation-context.tsx`) manages all consultation data (student info, grades, achievements, selections, master data, analysis results). Data is persisted locally via `@react-native-async-storage/async-storage`
- **Data Fetching**: `@tanstack/react-query` with a custom query client (`lib/query-client.ts`) that constructs API URLs from `EXPO_PUBLIC_DOMAIN` environment variable
- **Fonts**: Inter font family (400, 500, 600, 700 weights) loaded via `@expo-google-fonts/inter`
- **UI Libraries**: expo-haptics for tactile feedback, expo-linear-gradient, expo-blur, react-native-gesture-handler, react-native-keyboard-controller
- **PDF Export**: `expo-print` and `expo-sharing` for generating and sharing consultation results
- **Color System**: Centralized in `constants/colors.ts` with a blue/teal theme (`#1B4965` primary)

### Backend (Express.js)
- **Server**: Express 5 running on the same Replit instance, serves as API and static file host
- **Key API Routes**: 
  - `POST /api/upload-excel` — Parses uploaded Excel files (base64-encoded) using the `xlsx` library, validates required columns (PROGRAM STUDI, UNIVERSITAS, TINGKAT, JURUSAN DI SEKOLAH, DAYA TAMPUNG SEKARANG, DAYA TAMPUNG SEBELUMNYA, PEMINAT SEBELUMNYA, NILAI, PASSINGGRADE), returns structured program data
  - `POST /api/login` — Validates hardcoded credentials (attin/snbp2026)
- **Storage**: `MemStorage` class in `server/storage.ts` provides in-memory user storage (currently minimal, mainly a scaffold)
- **CORS**: Dynamic CORS configuration based on Replit environment variables
- **Static Serving**: In production, serves built Expo web assets; in development, proxies to Metro bundler

### Database (PostgreSQL via Drizzle)
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema**: Defined in `shared/schema.ts` — currently has a `users` table with `id`, `username`, `password` fields
- **Migrations**: Output to `./migrations` directory
- **Config**: `drizzle.config.ts` reads `DATABASE_URL` environment variable
- **Validation**: Uses `drizzle-zod` for schema-to-Zod validation
- **Note**: The database schema is minimal. Most app data (grades, achievements, selections) is stored client-side via AsyncStorage, not in the database. The actual storage implementation (`server/storage.ts`) currently uses in-memory storage, not Drizzle/Postgres.

### Build & Deploy
- **Development**: Two processes — `expo:dev` for the mobile/web client, `server:dev` for the Express backend
- **Production Build**: `expo:static:build` runs a custom build script (`scripts/build.js`), `server:build` uses esbuild to bundle the server
- **Production Run**: `server:prod` serves the built assets
- **Database Push**: `db:push` uses drizzle-kit to push schema changes

### Key Design Decisions
- **Client-side data storage**: All consultation data lives in React Context + AsyncStorage rather than the server database. This simplifies the architecture but means data is device-specific.
- **Excel parsing on server**: The Excel file upload is sent as base64 to the server, parsed with `xlsx` library, and returned as JSON. The parsed data is then stored client-side.
- **Hardcoded authentication**: Login uses fixed credentials without server-side session management, keeping things simple for a single-user consultation tool.
- **File-based routing**: Expo Router provides clean URL-based navigation matching the wizard flow.

## External Dependencies

- **PostgreSQL**: Database provisioned via Replit, connected through `DATABASE_URL` environment variable. Currently used minimally (users table only).
- **Drizzle ORM + drizzle-kit**: Database schema management and query building
- **xlsx (SheetJS)**: Server-side Excel file parsing for master data upload
- **Expo ecosystem**: Core mobile framework with numerous plugins (document-picker, image-picker, print, sharing, haptics, etc.)
- **React Query**: Server state management and API data fetching
- **AsyncStorage**: Local device storage for persisting consultation session data
- **No external auth services**: Authentication is hardcoded client-side
- **No external APIs**: All processing happens locally between the Expo client and Express server