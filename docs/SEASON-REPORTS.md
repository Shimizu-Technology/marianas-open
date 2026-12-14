# Season reports

A season report is the yearly close-out report MSJJF writes for the Guam Visitors Bureau, published at `/reports/:year`. Staff manage reports in **Admin → Season reports** (`/admin/reports`). The public index is `/reports`.

- A report is private until someone publishes it. Unpublished years return a real 404 from `GET /api/v1/season-reports/:year`.
- The public report is read from one `REPEATABLE READ`, read-only snapshot, so the report and its sections and items always come from the same moment, even while an import is replacing them. `/status` reads only the report row.
- Publishing applies only to the version the admin reviewed. Every content change moves the report's `content_revision`: its own fields (`year`, `title`, `subtitle`, `summary`, `highlights`, `pdf_public`), the cover and PDF, and any section or timeline item that is saved, deleted or reordered, including by the importer. Translations arriving and publishing or unpublishing don't move it. The editor sends the `content_revision` it showed with `POST /admin/season-reports/:id/publish`, and the server compares it under the row lock. If it changed, the request gets a 409 ("This report changed since you loaded it. Review the latest version, then publish.") and the editor reloads the latest version. A publish without `content_revision` gets a 422.
- The header shows **Season Report** and the home page's season block shows a "season in review" card (under the next event, or under the season-complete message) once at least one report is published (`GET /api/v1/season-reports/status`).
- Titles, prose, highlight labels and timeline text translate automatically after save (`Translatable` + `TranslateRecordJob`), like events. Attendance strings and highlight numbers are shown exactly as entered.
- Saving a changed field deletes that field's stored translations in the same save, so other languages show the current English until the job writes new ones. Any change to `highlights` (an edit, a new order, or an added or removed entry) clears all translated labels, so a translated label can't end up next to the wrong number. This applies to every model that uses `Translatable`.
  - A save edits the stored translations key by key in SQL (`translations - keys || supplied`) instead of writing its own copy of the whole column. A copy loaded before another save, or before a job finished, can't bring back a translation that was cleared or overwrite one that was written. Translations changed on the record alongside the new English, by assignment or in place, are kept for those fields.
  - The job checks each field's English against a fingerprint taken when it was queued, both before calling the API and again under the row lock. It writes the fields that still match and skips the ones edited since; each newer save queues its own job. The job sets `translated` only when it skipped nothing; otherwise the status stays `pending` for the newer job to finish. A failure is recorded as `failed` only when none of the job's fields were edited since.
- Photos come from the galleries of linked, public events (up to 3 per event, 12 in total). There is no separate photo upload.
- Timeline items show a link only to public events. A draft event's name is never copied into the report: the admin picker and the importer fill in the name only from public events, so a draft link needs a name typed by hand.
- Admin pages (`/admin/*`, including the report preview) are excluded from PostHog session replay, and their layout also carries `ph-no-capture`. The check uses React Router's own matcher, so any URL that reaches an admin route counts, whatever its letter case or percent-encoding.
- `highlights` must be a list of `{ value, label }` objects. `[]` or `null` clears it. Anything else (`false`, a string, a single object) is a 422 from the admin API, or an import error, and the saved highlights stay as they were.

## The PDF

The PDF download appears only when a PDF is attached **and** "Show a download button" (`pdf_public`) is on.

- No JSON payload, public or admin, contains a URL for the PDF. Reports expose `pdf_available` (and, for admin, `pdf_attached` and `pdf_filename`).
- Visitors download through `GET /api/v1/season-reports/:year/pdf`. Each request checks that the report is published and `pdf_public` is on, then redirects to a signed link that expires after 5 minutes (S3 presigned URL in production, the signed Disk URL in development and test). Otherwise it returns 404. The redirect is sent with `Cache-Control: private, no-store`, so neither a shared cache nor the browser keeps it.
- Staff download and preview through `GET /api/v1/admin/season-reports/:id/pdf` (signed-in viewers and staff). It returns the same 5-minute link as JSON, because admin requests use a bearer token that a browser redirect can't carry.
- Uploads are checked before they're attached: the request must contain a real file, the type is read from the file's bytes (not its name or declared type), and the size limits are enforced up front. The PDF must be a PDF; the cover must be JPEG, PNG or WebP. Empty files are rejected.

**Hiding is not revoking.** Unpublishing the report or turning off "Show a download button" stops new links at once. A link issued in the last 5 minutes keeps working until it expires, and anyone who already downloaded the file keeps their copy. The stored file also stays in the bucket, which serves objects by unsigned URL (the site's image pattern in `HasImageUrl`), so someone who learned its object URL some other way could still fetch it.

**To revoke a file, remove it in admin.** Removing or replacing the PDF or the cover deletes the old file from storage right away, in the same request (`has_one_attached … dependent: :purge`, not a background job), so its object URL and any signed link to it stop working. Upload a replacement if the report still needs one. A replacement is uploaded to storage before it touches the report, then swapped in together with the report's revision, so a failed upload leaves the current file in place and a publish holding the old revision gets the "changed since you loaded it" message. Removal deletes the stored object first; if storage refuses, the attachment is kept and Remove can simply be tried again. Making the bucket itself private would need an infrastructure change and is out of scope here. The cover image is public on purpose.

## Loading a draft from JSON

Use the importer to load a draft that a person then reviews in admin. It:

- creates or updates the report for `year`;
- replaces its sections and timeline items with the file's lists (`sections` and `items` must be lists; a missing or `null` list clears them, anything else stops the import), updating rows in place so a rerun of the same file changes nothing and queues no new translations;
- links `event_slug` to the matching event. An unknown slug is a warning and the item is saved without a link, but only if the item has its own `name`; without one, the import stops with an error naming the item number and slug. A slug for a draft event also needs its own `name`, because draft names are never copied into the report;
- never publishes. It refuses to touch a published report unless you pass `UNPUBLISH=1`, which takes the report offline before importing. The check runs on the locked report row inside the import transaction, so a publish that lands mid-import is never overwritten.

The cover photo and PDF are uploaded in admin, not through JSON.

```sh
# From a file
bin/rails "season_reports:import[tmp/2026-report.json]"

# From STDIN (for example in a Render shell)
bin/rails season_reports:import < report.json
bin/rails runner 'SeasonReports::Importer.cli($stdin)' < report.json

# Replace a report that is already published (it becomes unpublished)
UNPUBLISH=1 bin/rails "season_reports:import[report.json]"
```

## JSON shape

```json
{
  "year": 2031,
  "title": "2031 Season in Review",
  "subtitle": "One sample sentence under the title.",
  "summary": "Sample opening paragraph.\n\nA second sample paragraph.",
  "highlights": [
    { "value": "12+", "label": "sample countries" },
    { "value": "$1,000", "label": "sample prize money" }
  ],
  "pdf_public": false,
  "sections": [
    { "heading": "Overview", "body": "Sample overview paragraph." },
    { "heading": "Objectives", "body": "Sample lead-in:\n- First sample goal\n- Second sample goal" }
  ],
  "items": [
    {
      "kind": "tournament",
      "event_slug": "sample-pro-cup-2031",
      "date_text": "March 8–9",
      "location": "Sample City, Japan",
      "local_attendance": "1,200+",
      "visitor_attendance": "400+"
    },
    {
      "kind": "activity",
      "name": "Sample welcome night",
      "start_date": "2031-04-02",
      "location": "Sample Hall, Guam",
      "local_attendance": "150+"
    },
    {
      "kind": "campaign",
      "name": "Sample interview series",
      "start_date": "2031-05-01",
      "end_date": "2031-06-15",
      "location": "Korea",
      "notes": "Academies interviewed:\n- Sample Academy A\n- Sample Academy B"
    }
  ]
}
```

| Field | Notes |
| --- | --- |
| `year` | Required, unique, a whole number (`2031` or `"2031"`). The public URL is `/reports/<year>`. |
| `title`, `subtitle`, `summary` | `title` is required. Omitted text is cleared, because the file is the whole draft. |
| `highlights` | Up to 8 `{ value, label }` pairs. Both parts are required. Only `label` is translated. |
| `pdf_public` | Optional `true` or `false`. Left unchanged when omitted; `null` stops the import. |
| `sections[]` | `heading` (required) and `body`. Order follows the list. |
| `items[]` | `kind`: `tournament`, `activity` or `campaign` (default `tournament` when `event_slug` is set, otherwise `activity`). `name` defaults to the linked event's name when that event is public; it is required for draft events and unknown slugs. Dates are `YYYY-MM-DD`. `date_text` overrides the displayed dates. `local_attendance` (shown as Attendance) and `visitor_attendance` (shown as Competition entries) are display strings, up to 40 characters. |

### Text formatting

`summary`, section `body` and item `notes` use plain text. A blank line starts a new paragraph, and a line starting with `- `, `* ` or `• ` is a bullet point.

## Attendance wording

The timeline columns read **Attendance** (`local_attendance`) and **Competition entries** (`visitor_attendance`). The field names are from the first version, which split attendance into local and visiting people; MSJJF's reports count attendees and competition entries instead, so only the labels changed. Under the table: "Attendance figures as reported by MSJJF." followed by "For tournaments held outside Guam, the figures count people at that event, not visitors to Guam."

## Known limitations

- A record's translation status can briefly show the wrong value when edits overlap, for example `translated` while a newer edit is still waiting for its job. The translations still land, and translated text is always for the current English.
- A stale translation that was supplied explicitly (assigned alongside the English) is only possible from code paths that write translations directly. The season report editor and the importer never do.
