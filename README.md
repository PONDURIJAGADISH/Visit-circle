# Visit Circle

Digital stamp cards that bring customers back. Customers join by scanning a QR code, staff stamp cards with their phone camera, and the owner sees everything on a live dashboard. No app to install, no SMS.

**Live app:** https://pondurijagadish.github.io/visit-circle/

## Test it on your phones today (no accounts, about 2 minutes)

1. Unzip the folder on a laptop that is on the same Wi-Fi as your phones.
2. Start it:
   - **Windows:** double-click `START-WINDOWS.bat`. If Windows asks about the firewall, tick **Private networks** and click **Allow**.
   - **Mac:** right-click `start-mac.command` and choose **Open** (first time only).
   - Needs Python 3 (free from python.org; on Windows tick "Add Python to PATH" when installing).
3. A window shows an address like `http://192.168.1.5:8080`, and the browser opens it. Keep that window open while testing.
4. On your phone, scan the QR code on that page with the normal camera. It opens Visit Circle in the phone's browser, not in any app.
5. Customer phone: **Try the customer card**. Staff phone: **Staff app**, PIN **1234**. Owner: PIN **4321**.

Everything syncs through the laptop. Data is saved in `visit-circle-data.json`. Delete that file to start fresh.

On a home Wi-Fi the live camera view in the staff app is blocked by the phone (it needs a secure https address). Use **Photo of QR**, **Type code**, or the phone's own camera app instead. All three work. Online (step below), the live camera works too.

## Screens

| Screen | Link | PIN |
| --- | --- | --- |
| Customer sign-up (demo business) | `#/join/demo` | none |
| Staff scanner | `#/staff/demo` | 1234 |
| Owner dashboard | `#/owner/demo` | 4321 |
| Counter poster | `#/poster/demo` | none |
| Create a card for a new business | `#/new` | you choose |

Three ways it can run:

- **Wi-Fi mode** (`server.py`, above): phones on the same Wi-Fi sync through your laptop.
- **Online mode** (GitHub Pages + Supabase, below): works on any phone, anywhere.
- **Demo mode** (opening `index.html` directly): each device keeps its own data.

## Put it online

Hosting: upload this folder to a GitHub repository and turn on **Settings → Pages** (branch `main`, folder `/`). The address becomes `https://<your-username>.github.io/<repository>/`.

### Online database (about 10 minutes, free)

1. Go to https://supabase.com and sign up (GitHub sign-in works). Click **New project**, give it a name such as `visit-circle`, pick the **Mumbai** region, set a database password, and wait for it to finish.
2. In the left menu open **SQL Editor**, click **New query**, paste the whole of [`setup.sql`](setup.sql), and press **Run**. You should see "Visit Circle is set up."
3. Open **Project Settings → API Keys**. Copy the **Publishable key** (starts with `sb_publishable_`). Older projects show an **anon public** key instead; that works too.
4. Open **Project Settings → Data API** (or the project home page) and copy the **Project URL** (looks like `https://abcdefgh.supabase.co`).
5. Edit [`config.js`](config.js) in this repository (click the file, then the pencil icon), paste both values, and click **Commit changes**:

```js
window.VC_CONFIG = {
  supabaseUrl: "https://abcdefgh.supabase.co",
  supabaseKey: "sb_publishable_xxxxxxxx",
  business: "demo"
};
```

6. Wait about a minute for GitHub Pages to update, then open the live app. The top-right badge changes from **Demo mode** to **Live database**.

The publishable key is designed to be public. The app cannot read or change the tables directly; it can only call the functions in `setup.sql`, which check staff and owner PINs.

## Test it with two phones

1. On phone A (the customer), scan the counter QR on the **QR codes** tab of the dashboard, or open `#/join/demo`, and get a card.
2. On phone B (staff), open `#/staff/demo`, pick a name and enter PIN **1234**, tap **Start camera**, and point it at the QR on phone A's card.
3. Tap **Add stamp**. Phone A shows the new stamp within about 3 seconds, with confetti.
4. Open `#/owner/demo` on a laptop (PIN **4321**) and watch it update.

For quick testing, the demo business allows a new stamp on the same card after 1 minute. Change it in **Settings** (4 hours is a sensible real value).

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page shell and styles |
| `app.js` | The whole app: sign-up, card, staff scanner, dashboard, poster, demo store |
| `qr.js` | QR code generator (Kazuhiko Arase, MIT licence) |
| `config.js` | Your Supabase URL and key |
| `setup.sql` | Database tables and functions for Supabase |
| `server.py`, `START-WINDOWS.bat`, `start-mac.command` | Local Wi-Fi server for testing |
| `sw.js`, `manifest.webmanifest`, icons | Lets people add the app to their home screen |

## Limits of this prototype

- PINs are 4 digits with no lockout after wrong tries. Fine for testing; add rate limiting before real customers.
- Cards live in the browser, not yet in Google Wallet or Apple Wallet, so there are no "nearby" alerts yet.
- One phone number can hold one card per business.
