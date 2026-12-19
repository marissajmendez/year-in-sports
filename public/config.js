// ✏️ Edit this file to customize the site. No rebuild needed — just redeploy.
// When the Google Sheet is connected (orderEndpoint), PRICE / SHIPPING / ORDERS_OPEN / MAX_STICKERS come from the
// Sheet's "Settings" tab and the numbers below are only fallbacks. Discount codes live in the Sheet's "Codes" tab.
window.BOTTLE_CONFIG = {
  shopName: "Year in Motion",
  tagline: "Design your custom stat bottle.",
  price: 45, listPrice: 0, freeShipMin: 2,   // fallback display prices (Sheet is the real source)
  shipping: [
    { id: "pickup", label: "Local pickup (Austin, TX)", price: 0 },
    { id: "ship",   label: "Ship to me (USPS)",         price: 10 }
  ],
  // RESERVE MODE (pre-order): people reserve now, pay later once Strava's Year in Sport is out. When the Sheet is connected these come from its Settings tab.
  reserve: { on: false, price: 75, fullPrice: 100, deadline: "December 15", eta: "December 10", pricePoints: [], freeShipMin: 2, bonusMin: 0, bonusText: "" },
  // PAY WHAT YOU WANT + CHARITY: with the Sheet connected these come from its Settings tab (PAY_WHAT_YOU_WANT, SUGGESTED_PRICE,
  // COST_PER_BOTTLE, CHARITY_NAME, CHARITY_URL, CHARITY_END). The values here are only used for the ?demo preview.
  pwyw: { on: true, suggested: 45, cost: 25 },
  charity: { name: "Gazelle Foundation", url: "https://www.gazellefoundation.org/" },
  maxStickers: 20,                          // fallback (matches the Sheet); includes the name plate
  // Demo mode only (no orderEndpoint): codes the preview accepts. Live codes come from the Sheet.
  demoCodes: { FRIENDS25: { percent: 25 } },
  pay: {
    venmo: "marissajmendez",            // without the @
    zelle: "",
    paypal: "",
    cashapp: ""
  },
  orderEndpoint: "https://script.google.com/macros/s/AKfycbxt03VbYvDZdhEBsbEQsIPtBvaDiIPF8PmscV1au3vnu1-rTfTTUCju-bt8Fkr13e2G/exec",                        // paste your Apps Script web-app URL (see SETUP.md)

  // Turnaround shown before checkout
  productionBusinessDays: 10,
  shippingDays: "3–5 business days",

  intro: {
    eyebrow: "Handmade · Made to order",
    title: "Every activity counts.",
    body: "Strava's Year in Sport is out. Design your bottle, pay what feels right by Venmo, and it ships about 3 weeks after payment.",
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
    { title: "Cancel", text: "Cancel for a full refund any time before you pay, or within 24 hours of paying if your bottle hasn't been printed. Message Marissa to cancel." },
    { title: "Returns", text: "Every bottle is personalized, so returns and exchanges aren't accepted." },
    { title: "Problems", text: "If your bottle arrives damaged or a sticker is wrong, send a photo within 14 days and it will be replaced or fixed." }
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
      "We became friends over water bottles and over running. So what better way to celebrate our friendship than a bottle with each friend's own stats on it?",
      "Three of us started out as Gilbert's Gazelles, so every dollar above the cost of materials goes to the Gazelle Foundation, Coach Gilbert's nonprofit bringing clean water to Burundi."
    ],
    footer: "Made by Marissa. Questions? Text 916-317-1359."
  },
  heroArt: { plate: "hero-plate.png", rings: "hero-rings.png", fill: "hero-fill.png", halo: "hero-halo.png" },   // your "MY YEAR IN SPORT" name block; name + year are typed into it
  
  contactEmail: ""                          // shown in policies/footer if set
};
