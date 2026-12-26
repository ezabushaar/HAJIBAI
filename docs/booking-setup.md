# Appointment booking: one-time setup

Booking needs one OAuth app at Google and one at Microsoft, owned by Hajib LLC. Ez does these steps;
Claude never types the secrets.

## Google Calendar
1. Google Cloud Console, new project "HAJIB" (or the existing one), APIs & Services.
2. Enable "Google Calendar API".
3. OAuth consent screen: External, app name HAJIB.AI, support email, logo, links to hajib.ai/privacy and hajib.ai/terms.
   Scopes: openid, email, calendar.events, calendar.freebusy.
4. Credentials, Create OAuth client ID, type Web application.
   Authorized redirect URI: https://hajib.ai/api/calendar/google/callback
5. Put the client ID and secret in Vercel (Production): GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET.
6. Until Google verifies the app (calendar scopes are "sensitive"), up to 100 users can connect and see an
   "unverified app" warning. Submit for verification from the consent screen page.

## Microsoft Outlook
1. Microsoft Entra admin center, App registrations, New registration "HAJIB.AI".
   Supported accounts: "Accounts in any organizational directory and personal Microsoft accounts".
   Redirect URI (Web): https://hajib.ai/api/calendar/microsoft/callback
2. API permissions, Microsoft Graph, Delegated: offline_access, User.Read, Calendars.ReadWrite.
3. Certificates & secrets, New client secret (24 months).
4. Vercel (Production): MICROSOFT_CALENDAR_CLIENT_ID (the Application ID), MICROSOFT_CALENDAR_CLIENT_SECRET (the secret value).

## How it works
- Tokens are encrypted on the website (AES-256-GCM) with a key derived from the Supabase service key, and never reach a browser.
- The voice agent asks the website for free times and to book (signed requests, same derived-key method), so the agent never holds calendar tokens.
- Customers: Receptionist, Appointments. Connect a calendar, add what can be booked, set rules, turn booking on.
