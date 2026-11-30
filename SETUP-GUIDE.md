# IMBA website and administrator access

## Approved administrators
- sales@imbadesignandbuild.co.zw
- mpofunyasha2005@gmail.com

Both accounts can select **Create administrator account** at `/admin` in the live app, or `/admin.html` in this static package when connected. Choose a unique password with at least 12 characters and repeat it in Confirm password. Confirm the emailed verification link, then sign in. Creating an account does not bypass verification or grant other email addresses editor access.

## Live website
The live app is already connected to Lovable Cloud and its administrator rules are installed. Do not run the optional setup script against that existing database. Public pages do not link to the administrator page.

## Static package
This downloadable package is independent of the live app. Its optional connection settings in `supabase-config.js` remain blank; it needs an HTTPS host and browser-safe backend connection settings to enable online signup and publishing. Never put secret credentials in that file. A separately provisioned backend must implement `user_roles`, `site_content` and the verified-email role trigger; `setup-supabase.sql` is supplied for a new standalone database only. Email/password sign-in and email confirmation must be enabled, and the host's `/admin.html` must be an allowed confirmation destination.

When connected, visit `/admin.html`, create either approved account, confirm the email, and sign in. Edit and click **Publish Live (Cloud)**, then refresh a public page. Other accounts cannot publish or assign themselves roles.

Without a backend connection, hosted visitors cannot open the editor. On your own computer only, **Open Local Static Editor** allows editing and downloading `site-defaults.js`; replace the file and upload the website again. This local-only action does not grant live publishing access.

## Photographs
All eight supplied photographs are bundled. Additional static-editor uploads are compressed and embedded in the saved website content, so they remain portable without relying on the live app's private photo service. Large image collections can exceed browser storage limits. Existing live-app uploads continue to use private managed storage.
