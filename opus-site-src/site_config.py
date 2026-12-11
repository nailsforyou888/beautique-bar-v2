"""Beautique Bar — the ONE place for site-wide facts and marketing IDs.

Everything the website says about the business (names, addresses, phones, emails, hours, booking links, socials)
and every domain / tracking ID lives here. build.py and make_production.py import it; nothing else hard-codes these.

Tracking architecture (read before adding any ID):
  * Google Tag Manager is the ONLY tag loaded by the website (production build only).
  * GA4, Google Ads conversions/remarketing and any future tags are configured INSIDE the GTM container,
    never added to the site as separate gtag.js snippets — that would double-count pageviews and conversions.
  * So there is deliberately no GA4 / Google Ads ID in this file.

Values can be overridden at build time with environment variables (e.g. for a staging domain):
  BB_SITE_URL, BB_GTM_ID, BB_GOOGLE_SITE_VERIFICATION, BB_BING_SITE_VERIFICATION
"""
import os

# ---- Domain & tracking --------------------------------------------------------------------------
SITE_URL = os.environ.get('BB_SITE_URL', 'https://beautiquebar.com').rstrip('/')   # canonical, sitemap, OG, schema
GTM_ID = os.environ.get('BB_GTM_ID', 'GTM-M6WHQ2D5')                               # owner-supplied container (production build only)
# Search Console: prefer the DNS "Domain property" (no code). If you use the HTML-tag method instead, paste only the
# content="…" value here. Same for Bing Webmaster Tools (or import the site from Search Console, no code needed).
GOOGLE_SITE_VERIFICATION = os.environ.get('BB_GOOGLE_SITE_VERIFICATION', '')
BING_SITE_VERIFICATION = os.environ.get('BB_BING_SITE_VERIFICATION', '')

BUSINESS_NAME = 'Beautique Bar'

# ----------------------------------------------------------------------------------------------
# Locations (from the live site config: src/lib/site.ts)
LOC = {
  'yonge': dict(
    id='yonge', name='Yonge & York Mills', long='Beautique Bar on Yonge', href='/locations/yonge/',
    area='Toronto', street='3430 Yonge Street', city='Toronto, ON',
    addr='3430 Yonge Street, Toronto, ON', postal='M4N 2M9', locality='Toronto', short='Yonge', ig='https://www.instagram.com/beautiquebar_onyonge',
    phone='416-484-7788', tel='tel:+14164847788', text='437-434-4884', text_tel='sms:+14374344884',
    book='https://www.fresha.com/a/beautique-bar-on-yonge-toronto-3430-yonge-street-e0fzhnga/booking?menu=true',
    maps='https://maps.google.com/?cid=3115765850667802737',   # opens the Google listing itself (was a Maps search)
    cid='3115765850667802737', geo=(43.7334745, -79.4045807),   # Google Business Profile "Beautique Bar on Yonge" (Maps CID + pin), checked 22 Oct 2026
    fresha='https://www.fresha.com/a/beautique-bar-on-yonge-toronto-3430-yonge-street-e0fzhnga', fb='https://www.facebook.com/Beautiquebaryonge',
    where='Right on the Yonge line, north of Lawrence Avenue and south of York Mills.',
    serves='Yonge & York Mills, Lawrence Park, Leaside and North Toronto',
    photo=('img/yonge-colour-wall.webp', 1170, 1554, 'Inside Beautique Bar on Yonge: the colour wall, chandelier and stations'),
  ),
  'warden': dict(
    id='warden', name='Bridlewood Mall', long='Beautique Bar on Warden', href='/locations/warden/',
    area='Scarborough', street='2900 Warden Avenue', city='Scarborough, ON',
    addr='Bridlewood Mall, 2900 Warden Avenue, Unit 244 (2nd floor, by the library), Scarborough, ON', postal='M1W 2S8', locality='Scarborough', short='Bridlewood', ig='https://www.instagram.com/beautiquebar88',
    phone='647-770-5232', tel='tel:+16477705232', text='647-770-5232', text_tel='sms:+16477705232',
    book='https://www.fresha.com/a/nails-for-you-beautique-bar-toronto-2900-warden-avenue-bkuolnwc/booking?menu=true&pId=32159',   # direct to the service menu (the old /book-now/…m7weksrj link redirected to a Book/Group/Gift chooser)
    maps='https://maps.google.com/?cid=11450623828444848637',   # opens the Google listing itself (was a Maps search)
    cid='11450623828444848637', geo=(43.798763, -79.318636),   # Google Business Profile "Beautique Bar" Unit 244 (Maps CID + pin), checked 22 Oct 2026
    fresha=None, fb=None,   # Fresha venue is still shared with Nails For You; add it here once Fresha splits it
    where='Unit 244, on the 2nd floor of Bridlewood Mall, by the library.',
    serves='Scarborough, Bridlewood, L’Amoreaux and surrounding communities',
    photo=('img/bridlewood-interior.webp', 1448, 1086, 'Inside Beautique Bar at Bridlewood Mall: manicure stations, the colour wall and wood-slat walls'),
  ),
}
HOURS = {  # owner-supplied, 24 Sep 2026
  'yonge':  [('Mon–Fri', ['Monday','Tuesday','Wednesday','Thursday','Friday'], '10:00', '20:00'), ('Sat', ['Saturday'], '10:00', '19:00'), ('Sun', ['Sunday'], '10:00', '18:00')],
  'warden': [('Mon–Fri', ['Monday','Tuesday','Wednesday','Thursday','Friday'], '10:00', '20:00'), ('Sat', ['Saturday'], '09:00', '19:00'), ('Sun', ['Sunday'], '11:00', '18:00')],
}

HOLIDAY = {'yonge': [], 'warden': []}   # (date, open, close) or (date, None, None) for closed; from content/salons.yml

EMAIL_Y = 'beautiquebar.yonge@gmail.com'      # Yonge & York Mills
EMAIL_W = 'beautiquebar88@gmail.com'          # Bridlewood Mall
EMAILS = {'yonge': EMAIL_Y, 'warden': EMAIL_W}
# ---- Editable salon details (Pages CMS) -------------------------------------------------------------
# Phones, texting numbers, emails, booking links and hours are edited in /content/salons.yml (Pages CMS form
# "Salon details & hours"). The values above are only the originals; the file below always wins.
def _load_salons():
    import re, yaml
    from pathlib import Path
    f = Path(__file__).resolve().parent.parent / 'content' / 'salons.yml'
    data = yaml.safe_load(f.read_text()) or {}
    week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    def digits(v, field, k):
        d = re.sub(r'\D', '', str(v or ''))
        d = d[1:] if len(d) == 11 and d.startswith('1') else d
        if len(d) != 10:
            raise SystemExit(f'content/salons.yml: {k} {field} "{v}" is not a 10-digit phone number')
        return f'{d[:3]}-{d[3:6]}-{d[6:]}', d
    for k, l in LOC.items():
        c = data.get(k) or {}
        if c.get('phone'):
            l['phone'], d = digits(c['phone'], 'phone', k); l['tel'] = f'tel:+1{d}'
        if c.get('text'):
            l['text'], d = digits(c['text'], 'text', k); l['text_tel'] = f'sms:+1{d}'
        if c.get('book'):
            if not str(c['book']).startswith('https://'):
                raise SystemExit(f'content/salons.yml: {k} booking link must start with https://')
            l['book'] = str(c['book']).strip()
        if c.get('email'):
            EMAILS[k] = str(c['email']).strip()
        if c.get('hours'):
            rows = []
            for h in c['hours']:
                o, cl = str(h['open']).strip(), str(h['close']).strip()
                for t in (o, cl):
                    if not re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d', t):
                        raise SystemExit(f'content/salons.yml: {k} time "{t}" must look like 10:00 or 19:00')
                days = [d for d in week if d in (h.get('days') or [])]
                if not days:
                    raise SystemExit(f'content/salons.yml: {k} hours row "{h.get("label")}" has no days ticked')
                rows.append((str(h.get('label') or days[0][:3]).strip(), days, o, cl))
            HOURS[k] = rows
        if c.get('holiday_hours'):
            import datetime as _dt
            try:
                from zoneinfo import ZoneInfo
                today = _dt.datetime.now(ZoneInfo('America/Toronto')).date()
            except Exception:
                today = _dt.date.today()
            rows = []
            for h in c['holiday_hours']:
                try:
                    day = h['date'] if isinstance(h['date'], _dt.date) else _dt.date.fromisoformat(str(h['date']).strip())
                except Exception:
                    raise SystemExit(f'content/salons.yml: {k} holiday date "{h.get("date")}" must look like 2026-12-24')
                if day < today:
                    continue
                if h.get('closed'):
                    rows.append((day, None, None)); continue
                o, cl = str(h.get('open') or '').strip(), str(h.get('close') or '').strip()
                for t in (o, cl):
                    if not re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d', t):
                        raise SystemExit(f'content/salons.yml: {k} holiday {day} time "{t}" must look like 10:00 or 19:00 (or tick closed)')
                rows.append((day, o, cl))
            HOLIDAY[k] = sorted(rows)

_load_salons()
EMAIL_Y, EMAIL_W = EMAILS['yonge'], EMAILS['warden']

IG = 'https://www.instagram.com/beautiquebar88'
IG_YONGE = 'https://www.instagram.com/beautiquebar_onyonge'
FB = 'https://www.facebook.com/Beautiquebaryonge'
