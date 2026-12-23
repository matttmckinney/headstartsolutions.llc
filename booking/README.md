# Booking page

`/book` lets anyone pick a 30-minute or one-hour Zoom call. `Code.gs` runs in Matt's Google account, checks Google Calendar for conflicts, and sends the visitor a calendar invitation with Matt's Zoom link. Matt also gets an email with what the visitor wrote.

## Set up (about 5 minutes, once)

1. Signed in to the Google account whose calendar you use, open [script.google.com](https://script.google.com) and click **New project**.
2. Replace everything in the editor with the contents of [`Code.gs`](Code.gs).
3. Near the top, paste your Zoom link between the quotes after `zoomLink`, then save. In Zoom, it's the invite link for your Personal Meeting ID or for a recurring meeting. Don't add it to this repository, which is public.
4. Choose `checkSetup` in the toolbar and click **Run**. Approve the permissions. The log should say "Calendar OK" and "Zoom link OK".
5. Click **Deploy**, **New deployment**, type **Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**. Deploy and copy the web app URL.
6. Put that URL in `API` at the top of `book.js`. It isn't a secret. Then book a test call with a different email address.

Every call uses the same Zoom link, so turn on the **Waiting Room** in Zoom. Otherwise someone who arrives early can walk into the call before theirs.

## Change hours and limits

Edit `SETTINGS` at the top of the script in Google, then **Deploy**, **Manage deployments**, edit, **New version**. That keeps the same URL. The defaults are weekdays 9 to 5 in the calendar's time zone, 15 minutes between events, 4 hours' notice, and 30 days ahead.

- Calendar events marked "Free" and declined events don't block times. To block a day, add a "Busy" event.
- Only the account's main calendar is checked at first. To check others shown in your Google Calendar, add their addresses to `alsoCheck`, in the copy in Google only.
- Bookings are capped at 10 a day in total and 2 upcoming per email address, to limit abuse.
- Deleting or moving the calendar event tells the visitor. The Zoom link stays the same.

## Test

```sh
node --test tests/*.test.mjs
```

This runs the real script against stand-ins for Google.
