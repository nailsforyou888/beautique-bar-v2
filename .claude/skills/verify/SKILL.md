---
name: verify
description: Check a Beautique Bar website change end to end by building the site and using it in a real browser at desktop and phone size, before saying it is done. Use after any change to content/, opus-site-src/ or opus-design-v1/ (prices, hours, text, photos, layout, booking links), before a commit or merge to main, and after a publish to check the live site.
---

# Verify the Beautique Bar site

Prove the change works by using the site the way a client would. A clean build or a tidy diff is not proof. Read-only: never commit, push or deploy as part of verifying.

## 1. Say what should be true

Read the diff (`git status`, `git diff`; if already committed, `git diff origin/main...`). Write one line per claim, such as "Yonge Spa Manicure shows $28 on the Yonge page", plus what must not change, such as the Bridlewood price. List every page the change can reach. Prices also appear as examples on service pages.

## 2. Build a copy and serve it

```bash
bash .claude/skills/verify/scripts/build.sh /tmp/bb-verify
```

This builds outside the repo, because building in place rewrites about 100 tracked files. If the build stops with a message, that is a finding: the publish would stop too.

Serve it as a background task, and stop it when finished:

```bash
python3 -m http.server 8766 --bind 127.0.0.1 --directory /tmp/bb-verify/opus-site-production
```

## 3. Run the standard check

```bash
node .claude/skills/verify/scripts/check.mjs http://127.0.0.1:8766 /tmp/bb-verify/shots /locations/yonge/ /nails/
```

List the changed pages at the end; those get screenshots. It checks every page in the build at 1440, 390 and 360 px wide for: load errors, script errors, broken images, sideways scrolling, and booking, call, text and WhatsApp links that don't match `content/salons.yml`. It also checks that every price in `content/menus/` is on the right salon page, and that the homepage booking dialog opens, offers both salons and closes.

Needs Node and Playwright. Without them, do the same checks by hand with the Chrome extension or the desktop app's browser, and say which ones you did.

## 4. Look, then try to break it

- Open the screenshots and look at them. The script can't see overlapping text, a bad photo crop or low contrast.
- Check each claim from step 1 on the page itself.
- Use what changed: open the menu, tap the button, tab through with the keyboard, scroll the homepage opening down and back up.
- Try the awkward case that fits: the longest service name at 360 px, a `$15/$20` price, a day marked closed, a holiday date that has passed, reduced motion.
- Search the built pages for the old price or wording. Explain or fix every one left.

Never complete a Fresha booking, or call or text a number. Checking where a link points is enough. The script blocks Google Tag Manager so tests don't count as ad clicks or visits; do the same in any other browser session.

## 5. Fix and check again

Fix what you find, rebuild, and rerun steps 3 and 4. Mention problems that were there before the change, but don't fix them unasked.

## 6. After a publish

A branch preview is at `https://<branch>.beautique-bar.pages.dev`, the live site at `https://beautiquebar.com`. Run step 3 with that address in place of the local one; the local build must still exist, because it supplies the page list. Then check what the local server can't: the short links in `_redirects` that the change touches, such as `/yonge` and `/fill`.

## Report

Start with one word: **PASS**, **FAIL**, or **BLOCKED** if the site couldn't be run. Then:

- each claim, what you did, and what you saw
- the screenshots of changed pages
- anything not checked, and why

Never report PASS for something you didn't see working. If prices, hours, services, phone numbers, addresses or booking links changed, add that the WhatsApp bot still needs the same change; this skill doesn't check the bot.

If a step here turns out to be wrong, fix this file as part of the same change.
