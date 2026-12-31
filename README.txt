MotoZ - motoz.store
===================

Static shop site on Vercel. Pushing to the main branch on GitHub deploys it.
The same push also deploys a second copy to a Cloudflare Worker at
motoz.zentalogic.com (build command: sh scripts/build-cloudflare.sh,
deploy command: npx wrangler deploy). worker/ runs the api/ handlers there.
Products come from a published Google Sheet (CSV). The link is set in TWO
places - update both if the sheet tab ever changes:
  - js/products.js  (SHEET_CSV_URL)
  - api/_sheet.js   (SHEET_CSV_URL)

Sheet columns
-------------
id           Unique number per row (never reuse one)
title        Row name, e.g. "Zeta Xc Blue cups"
category     Category tab, e.g. "Handguard XC"
price        Price in LKR, e.g. 2000
image        Photo path, e.g. images\cups\zeta xc blue.png
             Several photos: separate with |
description  Shown on the product page
in_stock     yes / no
group        Rows with the same group become one item with color choices
             (leave empty for single items)
color        Color of this row, e.g. Black, or "Black / Red bars" for two-tone
fits         Bikes it fits, separated with |, e.g. Honda XR150 | Yamaha WR250
             Use "Universal" for parts that fit any bike
old_price    Price before a discount. If higher than price, shows a "Save X LKR" badge

Photos
------
Product photos are sorted into category folders inside images/:
  cups/             Zeta XC and XC PRO cups
  full-sets/        Full handguard sets
  bars-and-lights/  Handguard bars and lights pair
  brake-hoses/      Brake hoses
  mirrors/          Side mirrors
  accessories/      Everything else (tail light, chain, fork parts, ...)
  unsorted/         Photos not used on the site yet
  logo/             Logo files (with / without phone) and merchandise mockups
Put a new photo in the matching folder and write that folder in the sheet's
image column, e.g. images\brake-hoses\break hose 50 cm red.jpg. For faster
loading, compressed copies live in images/opt (WebP) and images/og (link
preview JPEGs) - ask to regenerate them after adding photos.

Other pieces
------------
api/share.js    /p/<id> share links with product photo previews
api/sitemap.js  /sitemap.xml for Google, built from the sheet
WhatsApp orders rotate between the two numbers in js/ui.js
