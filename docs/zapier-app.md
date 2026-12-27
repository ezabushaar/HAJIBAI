# HAJIB.AI Zapier app: definition

Ez creates this once in the Zapier Platform UI (developer.zapier.com, "Start a Zapier integration",
owned by Hajib LLC). Everything it calls already exists in the public API.

## Authentication
- Type: API Key. Field: `api_key` (label "HAJIB API key", help "Create one in HAJIB: Settings, Apps and API").
- Every request: header `Authorization: Bearer {{bundle.authData.api_key}}`.
- Test request: GET https://hajib.ai/api/v1/me  (connection label: `{{business.name}}`).

## Triggers (polling, newest first; Zapier dedupes by `id`)
| Key | Name | Request | Result path |
| --- | --- | --- | --- |
| new_call | New call | GET https://hajib.ai/api/v1/calls?limit=25 | `calls` |
| new_message | New message | GET https://hajib.ai/api/v1/messages?limit=25 | `messages` |
| new_booking | New appointment | GET https://hajib.ai/api/v1/bookings?limit=25 | `bookings` |
| new_contact | New or updated caller | GET https://hajib.ai/api/v1/contacts?limit=25 | `contacts` |

## Actions
| Key | Name | Request |
| --- | --- | --- |
| mark_message | Mark a message seen or done | PATCH https://hajib.ai/api/v1/messages/{{message_id}} body `{"status": "seen" or "done"}` (needs a read-and-write key) |

## Publishing
Test each trigger with a sample, add the HAJIB logo and description, then submit for public listing.
