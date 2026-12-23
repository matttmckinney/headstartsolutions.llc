# Booking page

`/book` lets anyone pick a 30-minute or one-hour Zoom call. `Code.gs` runs in Matt's Google account, checks the calendar for conflicts, creates the Zoom meeting, and sends the visitor a Google Calendar invitation with the Zoom link. Matt also gets an email with what the visitor wrote.

## Set up (about 15 minutes, once)

**1. Create the Zoom keys**

1. Sign in at [marketplace.zoom.us](https://marketplace.zoom.us) with the Zoom account that hosts the calls.
2. Open **Developers**, then **Build an app**, and choose **Server-to-Server OAuth app**. Name it "Booking page".
3. Fill in the required fields under **Information**.
4. Under **Scopes**, add `meeting:write:meeting:admin` (create a meeting for a user).
5. Under **Activation**, activate the app. Keep the **App credentials** page open for the next part.

**2. Add the script to Google**

1. Signed in to the Google account whose calendar you use, open [script.google.com](https://script.google.com) and click **New project**.
2. Replace everything in the editor with the contents of [`Code.gs`](Code.gs) and save.
3. Under **Project Settings**, **Script Properties**, add three properties using the values from Zoom: `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`. Don't share these or put them in a file.
4. Back in the editor, choose `checkSetup` in the toolbar and click **Run**. Approve the permissions. The log should say "Calendar OK" and "Zoom keys OK".
5. Click **Deploy**, **New deployment**, type **Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**. Deploy and copy the web app URL.

**3. Connect the page**

Put the web app URL in `API` at the top of `book.js`. The URL isn't a secret. Then book a test call with a different email address.

## Change hours and limits

Edit `SETTINGS` at the top of the script in Google, then **Deploy**, **Manage deployments**, edit, **New version**. That keeps the same URL. The defaults are weekdays 9 to 5 in the calendar's time zone, 15 minutes between events, 4 hours' notice, and 30 days ahead.

- Calendar events marked "Free" and declined events don't block times. To block a day, add a "Busy" event.
- To check more calendars, add their ids to `alsoCheck`.
- Bookings are capped at 10 a day in total and 2 upcoming per email address, to limit abuse.
- Deleting or moving the calendar event tells the visitor, but doesn't change the meeting in Zoom. The Zoom link still works after a move.

## Test

```sh
node --test tests/*.test.mjs
```

This runs the real script against stand-ins for Google and Zoom.
