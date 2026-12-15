This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Google sign-in

The Google button on `/login` uses the existing public Supabase URL and publishable key. Follow the [Supabase Google setup guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) for each environment.

1. In Google Cloud, create a Web application OAuth client. Add the app origins (including `http://localhost:3000` for development). Use the callback URL shown by Supabase, typically `https://<project-ref>.supabase.co/auth/v1/callback`, as the authorized redirect URI.
2. In Supabase Authentication, open the Google provider, enter the client ID and secret, enable Google and save. Keep the secret in Supabase.
3. In Supabase URL Configuration, add `http://localhost:3000/auth/callback` and the corresponding production URL to Redirect URLs. Preserve the existing Site URL used for password recovery.

Test in a private window with an active member's Google account. After consent, the app exchanges the code at `/auth/callback` and redirects to `/`. Access still requires a matching MongoDB profile by Supabase user ID. Canceling consent should return to login with an error.

## Member invitations

Run `pnpm db:indexes` before rolling out invitations. This creates a partial unique
index for linked Supabase IDs before dropping the original full unique index.
Existing Supabase invitations still use the original confirmation and password pages.

Before deploying, run `pnpm seed:settings` for each target database with
`MONGODB_URI`, `MAIL_FROM_NAME` and `MAIL_FROM_EMAIL` configured. The script creates
the unique index on `settings.name` and inserts only missing sender settings.
It validates both values before writing. After verifying the migration, remove
the two sender variables from that environment. Invitations read both settings
from MongoDB on each send. Missing or invalid settings prevent delivery.

Keep the server-only variables `BREVO_API_KEY` and `APP_URL` (the public HTTPS app origin, defaulting to http://localhost:3000 in
development). Verify the sender in Brevo and disable click tracking for invitation
links. Keep these values out of version control.

Enable email signup with confirmation, Google and Facebook in Supabase. Allow
`/auth/invite/finish` on each app origin in Supabase Redirect URLs, in addition to
`/auth/callback` for ordinary sign-in. Keep the password recovery Site URL unchanged.
Brevo delivers invitations. Supabase delivers password signup confirmations and
recovery emails. Open confirmation links in the browser that began signup.

New profiles remain invited until the verified email matches. A new invitation
invalidates the previous link and expires after seven days. Use Resend invitation
in the Users menu after expiry, failed delivery or restoring an unlinked profile.
Test with a designated mailbox before rollout. Confirm that the wrong account
cannot activate, the matching account can enter, and the link cannot be reused.
