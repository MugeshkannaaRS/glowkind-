# Glowkind Supplier Desk

A full-stack supplier follow-up workspace. The React interface uses a server API and persistent SQLite storage locally. The hosted project uses Cloudflare D1 and the site's private sign-in.

## Run the complete project

1. Install Node.js 22.13 or later and npm.
2. Open the extracted Glowkind project folder in a terminal.
3. Run `npm ci`.
4. Run `npm run local`.
5. Open http://127.0.0.1:8787.

The local command builds the app, prepares the database and starts the server on your computer. Keep the terminal open. Local data lives in `.wrangler/state` and survives restart. The local app opens as Founder and includes an Operations view. The server binds to localhost for individual testing.

## Date tracking

The date button shows the live server date in India Standard Time. This date drives deadline checks, new order defaults, time logs and weekly reports. Activity timestamps record the actual time and display in IST.

To reproduce the fictional case, click the date button as Founder and switch to the demo date of 14 January 2027. The same control switches back to live mode. Time logs keep the date they were recorded against, so switching modes can change which entries appear in the seven-day report.

## Project folders

| Folder | Contents |
|---|---|
| app | User interface and the API route at /api/desk |
| lib | Order rules, role checks, date tracking, assistant and Excel processing |
| drizzle | Local and hosted database schema |
| scripts | Build and local startup |
| tests | Automated checks |
| worker | Hosted server entry point |

Run `npx tsc --noEmit` for type checking and `sh scripts/test-desk.sh` for automated tests.

The project starts with five fictional purchase orders. Messages use editable templates and require approval before manual sending. Reply analysis runs locally. Reset restores the sample workspace and clears saved changes.
