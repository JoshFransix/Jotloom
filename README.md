# JotLoom

A note-taking web app with voice-to-text capabilities. Built with Nuxt 3, Vuetify, and a custom NestJS backend.

## Features

- Voice-to-text note creation using Web Speech API
- Email/password authentication
- Google OAuth login
- Works without a connection, and can be installed as an app
- Notes save as you type, with search
- Responsive design
- Sessions that scripts on the page cannot read

## Tech Stack

- **Nuxt 3** - Vue framework
- **Vuetify 3** - Material Design components
- **Tailwind CSS** - Styling
- **Pinia** - State management
- **Yjs** - Notes that merge instead of overwriting each other
- **Dexie** - IndexedDB, where notes live on the device
- **AOS** - Scroll animations
- **Custom Backend** - NestJS + PostgreSQL (see `/Jotloom-backend`)

## Prerequisites

- Node.js 20.19 or higher
- Running backend server (see backend README)

## Installation

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
```

The app runs on `http://localhost:9000`

## Backend Setup

This frontend requires the JotLoom backend to be running. Check the backend folder for setup instructions.

**Quick backend start:**
```bash
cd ../Jotloom-backend
npm install
# Configure .env file
npm run migration:run
npm run start:dev
```

Backend runs on `http://localhost:3000`

## Configuration

The app uses environment variables for configuration. Create a `.env` file:

```bash
# Copy the example file
cp .env.example .env
```

**Environment Variables:**

- `NUXT_PUBLIC_API_URL` - Backend API URL (default: `http://localhost:3000`)

For production, set the environment variable:
```bash
NUXT_PUBLIC_API_URL=https://your-api-url.com
```

Or configure it in your hosting platform's environment settings.

## Project Structure

```
composables/
  ├── useAuthApi.ts     # Signing in and out
  ├── useDictation.ts   # Speech to text
  ├── useNoteEditor.ts  # Fields that save themselves
  └── useNotes.ts       # The list of notes
lib/
  ├── api-client.ts     # Requests and session renewal
  └── notes/            # Notes on the device
pages/
  ├── index.vue         # Landing page
  ├── auth/             # Login/signup
  └── dashboard/        # Notes dashboard
components/
  ├── Auth/             # Auth forms
  ├── Dashboard/        # Notes UI
  └── Nav/              # Navigation
```

## Available Scripts

```bash
npm run dev      # Development server
npm test         # Unit tests
npm run build    # Production build
npm run preview  # Preview production build
npm run generate # Generate static site
```

## Authentication Flow

1. Signing in returns a short-lived access token, which stays in memory.
2. The session itself is an `HttpOnly` cookie, so no script can read it.
3. When the access token runs out, the app renews it once and repeats the request.
4. Losing the connection does not log anyone out.

The app and the API have to share a parent domain in production, or browsers will not send the cookie.

## Notes on the device

Each person has their own IndexedDB database with two tables:

- `updates` holds every change to every note as a small Yjs update. This is the note itself.
- `notes` holds the title and text the list shows. It is written in the same transaction, so the two cannot disagree.

Typing turns into the smallest possible edit instead of replacing the text, so two tabs can change one note without losing anything. Long histories are folded into a single update when a note is opened. Deleting a note removes its contents and leaves a marker behind.

A service worker keeps the app itself on the device. New versions wait until the person chooses to reload.

Notes do not reach the server yet. That comes with sync.

## Contributing

Pull requests are welcome. For major changes, open an issue first to discuss what you'd like to change.

## License

MIT

## Contact

Created by [joshfransix@gmail.com](mailto:joshfransix@gmail.com)
