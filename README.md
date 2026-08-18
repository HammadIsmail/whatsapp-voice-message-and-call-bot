# Awaaz — WhatsApp voice operations

A mobile-first Next.js 16 application for managing WhatsApp conversations, AI-assisted Urdu replies, automatic voice responses, and incoming voice-note transcription.

## Product areas

- `/chats` — conversation inbox, transcripts, AI drafts, playback, and manual voice replies.
- `/settings` — Auto Reply, default Uplift voice, cached voice previews, and AI configuration.
- `/` redirects to the chat inbox.

Desktop uses a persistent sidebar and split chat workspace. Mobile uses focused list/conversation screens and bottom navigation.

## Environment

```env
DATABASE_URL=

OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.6-luna

WHATSAPP_TOKEN=
PHONE_NUMBER_ID=
VERIFY_TOKEN=

UPLIFT_API_KEY=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

All values are server-only and must not use the `NEXT_PUBLIC_` prefix.

## Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Meta webhook

- Callback: `https://YOUR-PUBLIC-DOMAIN/api/whatsapp/webhook`
- Verify token: the exact `VERIFY_TOKEN` value
- Subscription: `messages`

## Incoming voice notes

For an audio webhook, the server stores a placeholder message, downloads the protected media from Meta, transcribes it with `gpt-4o-mini-transcribe`, uploads the audio to Cloudinary, and updates the PostgreSQL message with both transcript and playback URL. Auto Reply runs only after transcription is complete.

## Voice preview caching

Pressing Play for a voice checks the `voice_previews` table first. If missing, one short Uplift sample is generated, uploaded to Cloudinary, and stored in PostgreSQL. Every later play uses the stored URL and does not call Uplift again.

## PostgreSQL schema

The application creates and maintains:

- `messages` — inbound/outbound conversation history, transcripts, audio URLs, and delivery state.
- `app_settings` — persistent Auto Reply and default voice selection.
- `voice_previews` — one cached Cloudinary preview URL per Uplift voice ID.

For production, add dashboard authentication, structured background jobs, rate limiting, observability, and database migrations managed outside request handling.
