# Season reports

A season report is the yearly close-out report MSJJF writes for the Guam Visitors Bureau, published at `/reports/:year`. Staff manage reports in **Admin → Season reports** (`/admin/reports`). The public index is `/reports`.

- A report is private until someone publishes it. Unpublished years return a real 404 from `GET /api/v1/season-reports/:year`.
- The header shows **Season Report** and the home page's off-season block shows a "season in review" card once at least one report is published (`GET /api/v1/season-reports/status`).
- Titles, prose, highlight labels and timeline text translate automatically after save (`Translatable` + `TranslateRecordJob`), like events. Attendance strings and highlight numbers are shown exactly as entered.
- Saving a changed field deletes that field's stored translations in the same save, so other languages show the current English until the job writes new ones. Any change to `highlights` (an edit, a new order, or an added or removed entry) clears all translated labels, so a translated label can't end up next to the wrong number. A queued job skips writing if the English changed after it was queued; the newer save queues its own job. This applies to every model that uses `Translatable`.
- Photos come from the galleries of linked, public events (up to 3 per event, 12 in total). There is no separate photo upload.
- Timeline items show a link only to public events. A draft event's name is never copied into the report: the admin picker and the importer fill in the name only from public events, so a draft link needs a name typed by hand.
- Admin pages (`/admin/*`, including the report preview) are excluded from PostHog session replay, and their layout also carries `ph-no-capture`.

## The PDF

The PDF download appears only when a PDF is attached **and** "Show a download button" (`pdf_public`) is on.

- No JSON payload, public or admin, contains a URL for the PDF. Reports expose `pdf_available` (and, for admin, `pdf_attached` and `pdf_filename`).
- Visitors download through `GET /api/v1/season-reports/:year/pdf`. Each request checks that the report is published and `pdf_public` is on, then redirects to a signed link that expires after 5 minutes (S3 presigned URL in production, the signed Disk URL in development and test). Otherwise it returns 404.
- Staff download and preview through `GET /api/v1/admin/season-reports/:id/pdf` (signed-in viewers and staff). It returns the same 5-minute link as JSON, because admin requests use a bearer token that a browser redirect can't carry.
- Uploads are checked before they're attached: the request must contain a real file, the type is read from the file's bytes (not its name or declared type), and the size limits are enforced up front. The PDF must be a PDF; the cover must be JPEG, PNG or WebP. Empty files are rejected.

**Remaining risk.** Unpublishing or hiding the PDF stops new downloads immediately, and a link someone already received stops working within 5 minutes. Anyone who already downloaded the file keeps their copy. The bucket itself still serves objects by unsigned URL (the site's image pattern in `HasImageUrl`), so someone who learned the object's key some other way could still fetch it. Making the bucket private would need an infrastructure change and is out of scope here. The cover image is public on purpose and still uses that pattern.

## Loading a draft from JSON

Use the importer to load a draft that a person then reviews in admin. It:

- creates or updates the report for `year`;
- replaces its sections and timeline items with the file's lists, updating rows in place so a rerun of the same file changes nothing and queues no new translations;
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
| `pdf_public` | Optional. Left unchanged when omitted. |
| `sections[]` | `heading` (required) and `body`. Order follows the list. |
| `items[]` | `kind`: `tournament`, `activity` or `campaign` (default `tournament` when `event_slug` is set, otherwise `activity`). `name` defaults to the linked event's name when that event is public; it is required for draft events and unknown slugs. Dates are `YYYY-MM-DD`. `date_text` overrides the displayed dates. Attendance values are display strings, up to 40 characters. |

### Text formatting

`summary`, section `body` and item `notes` use plain text. A blank line starts a new paragraph, and a line starting with `- `, `* ` or `• ` is a bullet point.

## Attendance wording

The timeline columns read **Local attendance** and **Visitors and participants**. Under the table: "Attendance figures as reported by MSJJF." followed by "For tournaments held outside Guam, the figures count people at that event, not visitors to Guam."
