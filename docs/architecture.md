# How JotLoom works

JotLoom is a notes app that keeps working without a connection and lets several people write in one note at the same time. This page explains how it does that, and why it is built this way.

The code is in two repositories: the app (this one, Nuxt) and the [API](https://github.com/JoshFransix/Jotloom-backend) (NestJS).

## The big picture

```mermaid
flowchart LR
  subgraph Device
    UI[Editor] --> Doc[Yjs document]
    Doc --> DB[(IndexedDB)]
    DB --> Sync[Sync loop]
  end
  Sync -- "HTTP: push and pull" --> API
  API -- "WebSocket: new changes, cursors" --> Sync
  subgraph Server
    API[NestJS] --> PG[(PostgreSQL)]
    API <--> Redis[(Redis)]
  end
```

The device is where writing happens. An edit is stored in IndexedDB before anything goes over the network, so the app feels the same on a train as at a desk. The server is what devices use to find each other.

## Merging instead of overwriting

A note is a [Yjs](https://yjs.dev) document, not a string in a column. Each edit is a small update, and updates give the same result whatever order they arrive in. Two people can edit the same sentence offline and both edits survive.

Two details matter in practice:

- A text field only says what it contains now. The app works out the smallest edit that leads there, because replacing the whole text would throw away what others wrote in the meantime.
- Applying an update twice changes nothing. A request that got lost halfway is sent again, without any bookkeeping.

**The trade-off:** the server stores binary updates it cannot search with SQL. Search runs on the device instead, over text that is already there, and works offline too.

## Sync

1. The device sends the updates it has marked as pending.
2. It asks what changed since the last change it has seen.
3. It fetches the updates it is missing.

Each person has their own numbered feed of changes. The numbers are handed out under a lock that lasts until the transaction commits. Without it, number 8 could become visible before number 7, a device would remember 8, and never hear about 7.

## Live collaboration

The WebSocket only makes things faster. Text always goes through the same push request as offline edits, and once it is stored the server tells the other devices.

This way there is one path for writing, with one set of permission checks. Nobody ever sees text that the server might still lose. If the socket drops, the app checks every 30 seconds and catches up.

Each update carries the version of its note. A device that sees version 12 after version 10 knows it missed one, and syncs.

Cursors do travel over the socket, and are never stored. They are tied to the characters beside them rather than to a position, so they stay put while the text around them changes.

Redis passes messages between instances of the API, so people connected to different ones can still write together.

## Sharing

A note has one owner, plus editors and viewers who join through a link. The secret part of the link sits after the `#`, which browsers do not send to servers, so it stays out of access logs.

The hard cases are about time. Someone may be offline when the owner turns them into a viewer. Their edits are refused when they come back, but not thrown away: they end up in a copy that belongs to them.

## Folders and tags

They are private to each person, and stored as one more Yjs document. That gives them offline support, merging and live updates without any code of their own on the server.

## Version history

The server groups changes into edits: what someone wrote until they paused for five minutes. Replaying the edits in order gives every version. What was added and removed comes from Yjs itself, not from comparing two texts.

Restoring an old version is a normal edit. It merges with whatever others are doing, and undo takes it back.

## Signing in

The access token lasts 15 minutes and only lives in memory. The session is an `HttpOnly` cookie that no script can read, and it changes each time it is used. An old one that turns up again ends the session, because someone may have copied it.

The cookie is `SameSite=Strict`, so the app and the API share a parent domain.

## What it does not do

- A note's text is not encrypted end to end. The server can read it.
- Version history needs a connection. The device only keeps the note as it is now.
- A note takes up to 50 people, which keeps the work of each change small.
