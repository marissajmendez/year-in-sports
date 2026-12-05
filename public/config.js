// ✏️ Edit this file to customize the site. No rebuild needed — just redeploy.
// When the Google Sheet is connected (orderEndpoint), PRICE / SHIPPING / ORDERS_OPEN / MAX_STICKERS come from the
// Sheet's "Settings" tab and the numbers below are only fallbacks. Discount codes live in the Sheet's "Codes" tab.
window.BOTTLE_CONFIG = {
  shopName: "Your Year in Sports",
  tagline: "Design your custom stat bottle.",
  price: 100,                               // fallback display price (Sheet is the real source)
  shipping: [
    { id: "pickup", label: "Local pickup (Austin, TX)", price: 0 },
    { id: "ship",   label: "Ship to me (USPS)",         price: 10 }
  ],
  // RESERVE MODE (pre-order): people reserve now, pay later once Strava's Year in Sport is out. When the Sheet is connected these come from its Settings tab.
  reserve: { on: true, price: 75, fullPrice: 100, deadline: "December 15", eta: "December 10", pricePoints: [], freeShipMin: 2, bonusMin: 0, bonusText: "" },
  maxStickers: 14,                          // fallback; includes the name plate
  // Demo mode only (no orderEndpoint): codes the preview accepts. Live codes come from the Sheet.
  demoCodes: { FRIENDS25: { percent: 25 } },
  pay: {
    venmo: "marissajmendez",            // without the @
    zelle: "",
    paypal: "",
    cashapp: ""
  },
  orderEndpoint: "https://script.google.com/macros/s/AKfycbysVZDTLnddPNJQexz7ViHTXqiijDHoYwPNnIaKfk2q3Gyod9D24O3pefEvkb779NVpXQ/exec",                        // paste your Apps Script web-app URL (see SETUP.md)

  // Turnaround shown before checkout
  productionBusinessDays: 10,
  shippingDays: "3–5 business days",

  intro: {
    eyebrow: "Handmade · Made to order",
    title: "Every activity counts.",
    body: "Your year of miles, turned into stickers and applied by hand to your own bottle.",
    // the flip-sign line, shown at the very bottom of the page
    tagline: { before: "No matter the distance or miles apart,", words: ["running", "biking", "lifting", "gym", "yoga", "Pilates"], after: "friends are always close at heart." }
  },
  // Fill in the ones you know; blank rows are hidden. ✏️ CONFIRM these match the bottles you actually use.
  specs: [
    { label: "Capacity", value: "20 oz (600 ml)" },
    { label: "Bottle", value: "YETI Yonder with MagSlider lid, or an equivalent" },
    { label: "Stickers", value: "Printed transfer stickers, applied by hand" },
    { label: "Size of sticker area", value: "about 9.4\" around × 4.5\" tall" }
  ],
  care: [
    "Hand wash with mild soap and a soft sponge.",
    "Please don't put it in the dishwasher, microwave or freezer.",
    "Avoid scrubbing directly on the stickers and don't soak for long periods."
  ],
  // ✏️ REVIEW — these are sensible starting points, not legal advice.
  policies: [
    { title: "Cancellations", text: "Cancel any time before production starts (usually within 48 hours of payment) for a full refund. Once production starts, orders can't be canceled because each bottle is personalized." },
    { title: "Refunds", text: "Because every bottle is made to order with your own stats, returns and refunds for change of mind aren't available. If something is wrong with your order, see Replacements." },
    { title: "Replacements", text: "If your bottle arrives damaged, or there is a mistake on our end (a misspelling we introduced, wrong sticker, misprint), email a photo within 7 days for a remake or refund. If a stat or spelling you entered was wrong, a remake is at cost." }
  ],
  photos: [
    { src: "photos/bottle-1.jpg", alt: "Bottle with half-marathon race badges" },
    { src: "photos/bottle-2.jpg", alt: "Bottle with marathon badges and a logo-style badge" },
    { src: "photos/bottle-3.jpg", alt: "Bottle with royalty, PR and total distance stickers" },
    { src: "photos/bottle-4.jpg", alt: "Bottle with club, elevation and days-active stickers" }
  ],
  story: {
    eyebrow: "",
    title: "It started with water bottles.",
    body: [
      "We became friends over water bottles and over running. So what better way to celebrate our friendship than a bottle with each friend's own stats on it?"
    ],
    footer: "Handmade, one bottle at a time"
  },
  heroArt: { plate: "hero-plate.png", rings: "hero-rings.png", fill: "hero-fill.png", halo: "hero-halo.png" },   // your "MY YEAR IN SPORT" name block; name + year are typed into it
  
  contactEmail: ""                          // shown in policies/footer if set
};
