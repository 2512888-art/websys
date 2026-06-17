Firebase Cloud Function (Express) for 6-digit email verification

Overview
- Provides two endpoints:
  - POST /send-code { email }
  - POST /verify-code { email, code }
- Stores codes in Firestore collection `emailCodes` with expiration.
- Sends email via SMTP (configured via environment variables, see below).

Setup
1. Install Firebase CLI and initialize functions if not done:

```bash
npm install -g firebase-tools
firebase login
firebase init functions
```

2. Install dependencies inside `functions` folder:

```bash
cd functions
npm install
```

3. Configure SMTP credentials (choose one):
- Use `firebase functions:config:set` (recommended for production):

```bash
firebase functions:config:set smtp.host="smtp.example.com" smtp.port="587" smtp.secure="false" smtp.user="USERNAME" smtp.pass="PASSWORD" mail.from="no-reply@example.com"
```

In the function code we read `process.env.SMTP_HOST`, etc. For firebase `functions.config()` values to be available as env vars, either adapt code to use `functions.config().smtp` or set real environment variables. For local testing it's simplest to create a `.env` file or export env vars in your shell.

Example local env (Linux/macOS/PowerShell equivalent):

```bash
export SMTP_HOST=smtp.example.com
export SMTP_PORT=587
export SMTP_USER=youruser
export SMTP_PASS=yourpass
export FROM_EMAIL=no-reply@example.com
```

4. Emulate locally (recommended):

```bash
# from repo root
firebase emulators:start --only functions,firestore
# The functions emulator will expose the function at an URL like:
# http://localhost:5001/<PROJECT_ID>/us-central1/api
```

5. Deploy to Firebase:

```bash
# from repo root
firebase deploy --only functions
# After deploy the API endpoint will be:
# https://us-central1-<PROJECT_ID>.cloudfunctions.net/api
```

Frontend integration
- Set `backendEndpoint` in the frontend to the function base URL.
  - Local emulator example: `http://localhost:5001/<PROJECT_ID>/us-central1/api`
  - Deployed example: `https://us-central1-<PROJECT_ID>.cloudfunctions.net/api`
- Set `useBackend = true` in `회원가입/회원가입.html` to enable backend calls.

Example curl

```bash
# send code
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"user@sookmyung.ac.kr"}' \
  http://localhost:5001/<PROJECT_ID>/us-central1/api/send-code

# verify code
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"user@sookmyung.ac.kr","code":"123456"}' \
  http://localhost:5001/<PROJECT_ID>/us-central1/api/verify-code
```

Notes
- Do NOT commit real SMTP credentials to source control.
- For production email delivery use a reliable provider (SendGrid, Mailgun, SES) and set up proper SPF/DKIM.
- Consider adding rate-limiting, abuse detection, and logging/monitoring.
