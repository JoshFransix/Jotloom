# JotLoom

Notes that work without a connection, sync between devices and let several people write together. Built with Nuxt 3, Yjs and a NestJS backend.

[Open JotLoom](https://jotloom.joshfransix.work) | [How it works](docs/architecture.md) | [Backend](https://github.com/JoshFransix/Jotloom-backend)

## Features

- Voice-to-text note creation using Web Speech API
- Email/password authentication
- Google OAuth login
- Works without a connection, and can be installed as an app
- Notes save as you type
- Private folders and tags, and search through every note with Ctrl K
- Notes sync between devices, and edits made offline on both are merged
- Writing together live, with everyone's cursor in the text
- Sharing through links, for editing or only reading
- Version history, with who changed what and a way back
- Dark and light mode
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
- **Custom Backend** - NestJS + PostgreSQL (see [Jotloom-backend](https://github.com/JoshFransix/Jotloom-backend))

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

For production it is set in `netlify.toml`.

Or configure it in your hosting platform's environment settings.

## Project Structure

```
composables/
  ├── useAppearance.ts  # Dark and light mode
  ├── useAuthApi.ts     # Signing in and out
  ├── useDictation.ts   # Speech to text
  ├── useHistory.ts     # Earlier versions of a note
  ├── useLibrary.ts     # Your folders and tags
  ├── useNoteEditor.ts  # Fields that save themselves
  ├── useNotes.ts       # The list of notes
  ├── usePresence.ts    # Who else has the note open
  └── useSharing.ts     # Members and invite links
lib/
  ├── api-client.ts     # Requests and session renewal
  └── notes/            # Notes on the device, and syncing them
plugins/
  └── sync.ts           # Runs sync for whoever is logged in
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

Each person has their own IndexedDB database with three tables:

- `updates` holds every change to every note as a small Yjs update. This is the note itself.
- `notes` holds the title and text the list shows. It is written in the same transaction, so the two cannot disagree.
- `meta` holds how far this device has read the changes on the server.

Typing turns into the smallest possible edit instead of replacing the text, so two tabs can change one note without losing anything. Long histories are folded into a single update when a note is opened. Deleting a note removes its contents and leaves a marker behind.

A service worker keeps the app itself on the device. New versions wait until the person chooses to reload.

## Folders and tags

Everyone organizes their notes for themselves, including notes others shared with them. Folders and tags live in one more Yjs document per person, stored as the note that has the id of that person. That way they work offline, merge between devices and arrive live like any other note, without code of their own for it. The server lets nobody else write to that id.

The open note is part of the address, so reloading keeps it open and the back button on a phone returns to the list.

## Sync

Everything is written to the device first. Rows the server does not have yet are marked `pending`.

1. Pending updates are merged per note and sent. The mark is only taken off the rows that were sent, so an edit made meanwhile waits for the next run.
2. The app asks which notes changed since the last change it has seen, and fetches the updates it is missing.
3. A run that stops halfway is simply repeated, because receiving an update twice changes nothing.

A run starts one second after an edit, when the connection or the tab comes back, and every 30 seconds without a live connection. Failures wait longer each time, up to a minute. Only one tab syncs at a time.

Deleting a note wins over editing it. Logging out sends what is left, warns if something could not be sent, and then removes the notes from the device. When a session runs out by itself the notes stay, so nothing unsent is lost.

## Live

A WebSocket brings in changes as they are stored on the server, so another device shows them well within a second.

- Text always goes through sync. The socket only brings updates in, each with the version of its note, and a gap in the versions leads to a sync.
- Edits are sent every 100 ms while someone else has the note open, and after a second otherwise.
- Cursors travel over the socket only. They are tied to the characters next to them, so they stay in place while text around them changes.
- Changes from elsewhere leave your own caret where it was, wait while a keyboard is composing a word, and are left alone by undo.
- Without the socket the app goes back to checking every 30 seconds.

## Sharing

- The owner of a note turns on a link for editing, for reading, or both. Whoever opens one logs in and joins the note.
- The secret part of a link comes after the `#`, which browsers never send to the site.
- Someone who edited offline and was turned into a viewer meanwhile keeps those edits in a copy of their own.
- Leaving a note, or being removed from it, takes it off all of that person's devices.

## History

The server keeps what was written in one go as an edit: a Yjs update, with its authors and the time. The app replays the edits in order to build every version, and takes what was added and removed from Yjs itself instead of comparing texts.

- The history needs a connection, because a device only keeps the note as it is now.
- Restoring is an ordinary edit. It merges with what others are writing, undo takes it back, and the version from before stays in the list.
- People who can only read a note do not see its history, because it includes deleted text.

## Contributing

Pull requests are welcome. For major changes, open an issue first to discuss what you'd like to change.

## License

MIT

## Contact

Created by [joshfransix@gmail.com](mailto:joshfransix@gmail.com)
