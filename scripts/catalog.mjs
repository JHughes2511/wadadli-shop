// Starting catalog. `node scripts/build-data.mjs` turns this into public/data/products.json
// (static fallback) and db/seed.sql (first load of the database). After launch, edit
// products in the admin portal (/admin), not here.
const P = (name, pos) => ({ src: '/img/products/' + name + '.jpg', fit: 'contain', pos: pos || 'center', blend: 'multiply' });
const L = (name, pos) => ({ src: '/img/photos/' + name + '.jpg', fit: 'cover', pos: pos || '50% 8%', blend: 'normal' });
// Posters: web-size images only (1200 x 1800). Print files are never put on the site.
const POSTER = (name) => ({ src: '/img/posters/' + name + '.jpg', fit: 'contain', pos: 'center', blend: 'normal' });
const POSTER_SIZE = '18" x 24"';
const POSTER_DESC = [
  'Printed on Epson Somerset Velvet Fine Art Paper: a 100% cotton paper with a velvet-textured matte surface, designed to enhance depth and richness in prints. It offers archival performance with a luxurious texture.',
  'Giclée printed with archival pigment inks, as opposed to the dye inks that normal printers use. This lets the print capture the vibrancy, depth and texture of the art.'
];
const POSTER_D = ['Size: 18" x 24" (45.7 x 61 cm)', 'Borderless print', 'Epson Somerset Velvet Fine Art Paper, 100% cotton', 'Velvet-textured matte surface', 'Giclée printed with archival pigment inks'];
const STD = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const OVER = ['Oversized and boxy fit', 'Dropped shoulders', 'Made in Portugal', 'Fabric: 100% organic cotton | Rib 1x1 with 5% Lycra'];
const WB = "A classic 'Wadadli Brooklyn' shirt captures the essence of Caribbean culture, crafted from lightweight 7.9oz organic cotton with a smooth finish. Named after Antigua before colonization, Wadadli Brooklyn embodies the journey of immigrants who bring their roots with them. This shirt reflects the spirit of food and community, infused with nuff love. Made from high-quality materials, it's a meaningful addition to your wardrobe and a lovely gift for someone special, allowing them to wear the pride of Caribbean culture.";
const HOODIE = 'Premium double-layered hoodie with extra padding and a reversible design. Crafted from top-quality, sustainably sourced cotton, giving it a smooth, luxurious feel. "Wadadli Brooklyn" in Swarovski crystals.';
const HOODIE_D = ['100% organic cotton', 'Double-layered construction | Heavyweight fabric', 'Padded and reversible | Double-lined hood | True to size', 'Care: wash in cold water (below 20°C), hang dry'];

export const products = [
  { key: 'sky', name: 'Wood Script T-Shirt, Sky Blue', price: 5000, status: 'active', cat: 'tees', fit: 'reg', swap: true,
    imgs: [P('sky-front'), P('sky-back')], desc: [WB],
    details: ['Regular fit', 'Made in Portugal', 'Fabric: 100% organic cotton', 'Color: Sky Blue', '7.9oz | Heavyweight jersey | Unisex | Pre-shrunk'] },
  { key: 'bush', name: 'Bush Tea T-Shirt', price: 5500, status: 'active', cat: 'tees', fit: 'reg', swap: true,
    imgs: [P('bush-front'), P('bush-back'), L('bush-1')],
    desc: ["A bold 'Bush Tea' print captures the essence of effortless style, crafted from lightweight organic cotton with a smooth finish. This shirt is perfect for anyone who appreciates unique, sustainable fashion. Our commitment to quality shines through in this 7.9oz cotton jersey, paying homage to the soothing qualities of bush tea, which is celebrated in many traditional recipes. This T-shirt is a must-have for those who admire the artistry of herbal infusions."],
    details: ['Regular fit', 'Made in Portugal', 'Fabric: 100% organic cotton', '7.9oz | Heavyweight jersey | Unisex | Pre-shrunk', 'Model 1 is 5ft 8" and wearing a size M', 'Model 2 is 6ft 2" and wearing a size L'] },
  { key: 'orange', name: 'Wood Script T-Shirt, Orange', price: 5000, status: 'active', cat: 'tees', fit: 'reg', swap: true,
    imgs: [P('orange-front'), P('orange-back')], desc: [WB],
    details: ['Regular fit', 'Made in Portugal', 'Fabric: 100% organic cotton', 'Color: Orange', '7.9oz | Heavyweight jersey | Unisex | Pre-shrunk'] },
  { key: 'coffee', name: 'Coffee Arabica T-Shirt', price: 5500, status: 'active', cat: 'tees', fit: 'reg', swap: true,
    imgs: [P('coffee-front'), P('coffee-back'), L('coffee-1', '50% 45%'), L('coffee-2', '50% 45%'), L('coffee-3', '62% 50%')],
    desc: ["A bold 'Coffee' print captures the essence of effortless style, crafted from lightweight organic cotton with a smooth finish. This shirt is perfect for anyone who appreciates unique, sustainable fashion. Our commitment to quality shines through in this 7.9oz cotton jersey, paying homage to the rich and aromatic world of coffee, making it a great gift for coffee lovers. This T-shirt is a must-have for those who admire the artistry of their favorite brew."],
    details: ['Regular fit', 'Made in Portugal', 'Fabric: 100% organic cotton', 'Color: Burgundy', '7.9oz | Heavyweight jersey | Unisex | Pre-shrunk', 'Model is 5ft 7" and wearing size S'] },
  { key: 'mango', name: 'Julie Mango T-Shirt', price: 6000, status: 'active', cat: 'tees', fit: 'over', swap: true,
    imgs: [P('mango-front'), P('mango-back'), L('mango-1'), L('mango-2'), L('mango-3'), L('mango-4')],
    desc: ["A bold 'Julie Mango' print captures the essence of effortless style, crafted from heavyweight organic cotton and washed for a vintage effect. It is a shirt for anyone who appreciates unique, sustainable fashion. Our commitment to quality shines through in this 10.4oz cotton jersey to pay homage to mango lovers, making this T-shirt a must-have for those who admire the artistry of fruit art."],
    details: OVER.concat(['Color: Cream', '10.4oz | Heavyweight jersey | Unisex | Pre-shrunk 0–3%', 'Model is 6ft 1" and wearing size M']) },
  { key: 'ginger', name: 'Ginger T-Shirt', price: 6000, status: 'active', cat: 'tees', fit: 'over', swap: true,
    imgs: [P('ginger-front'), P('ginger-back'), L('ginger-2', '50% 45%'), L('ginger-3', '50% 45%')],
    desc: ["A bold 'Ginger' print captures the essence of effortless style, crafted from heavyweight organic cotton and washed for a vintage effect. This shirt is perfect for anyone who appreciates unique, sustainable fashion. Our commitment to quality shines through in this 10.4oz cotton jersey, paying homage to the versatility of ginger, known for its numerous health benefits, including anti-inflammatory properties and digestive support. This T-shirt is a must-have for those who admire the artistry of culinary ingredients and makes for a great souvenir to remember your culinary adventures."],
    details: OVER.concat(['Color: Stone Washed Grey', '10.4oz | Heavyweight jersey | Unisex | Pre-shrunk 0–3%', 'Model is 6ft 1" and wearing size M']) },
  { key: 'anniv', name: 'Wadadli Anniversary Tee', price: 0, status: 'coming_soon', cat: 'tees', fit: '', swap: true,
    imgs: [P('anniv-front-2'), P('anniv-back-2')], desc: ['Coming soon.'], details: [] },
  { key: 'pine', name: 'Pineapple T-Shirt', price: 6000, status: 'active', cat: 'tees', fit: 'over', swap: true,
    imgs: [P('pine-front'), P('pine-back'), L('pine-1', '28% 40%')],
    desc: ["A bold 'Pineapple' print captures the essence of effortless style, crafted from heavyweight organic cotton and washed for a vintage effect. It is a shirt for anyone who appreciates unique, sustainable fashion. Our commitment to quality shines through in this 10.4oz cotton jersey to pay homage to pineapple lovers, making this T-shirt a must-have for those who admire the artistry of fruit art."],
    details: OVER.concat(['Color: Vintage Black', '10.4oz | 240 GSM | Heavyweight jersey | Unisex | Pre-shrunk 0–3%', 'Care: wash inside out in cold water (below 20°C), hang dry, or dry clean']) },
  { key: 'nuff', name: "Wadadli 'Nuff Love' T-Shirt", price: 6000, status: 'sold_out', cat: 'tees', fit: 'over', swap: true,
    imgs: [P('nuff-front-2'), P('nuff-back-2')],
    desc: ["Island pride with the Wadadli 'Nuff Love' T-shirt. This classic white tee features a subtle 'W A.M.' logo to signify waking up early and getting breakfast after a late night. The back boasts a vibrant, illustrated map of the island, adorned with iconic landmarks and the phrase 'Nuff Love,' celebrating the spirit and beauty of island life. Crafted for comfort and style, this tee is perfect for anyone who loves to vacation on an island."],
    details: OVER.concat(['Color: White', '10.4oz | 240 GSM | Heavyweight jersey | Unisex | Pre-shrunk', 'Care: 0–3% shrinkage. Wash inside out in cold water (below 20°C), hang dry, or dry clean.']) },
  { key: 'peacebaby', name: 'Peace & Love Baby T-Shirt', price: 0, status: 'coming_soon', cat: 'tees', fit: '', swap: false,
    imgs: [L('peace-baby', '50% 55%')], desc: ['Coming soon.'], details: [] },
  { key: 'teal', name: "'Wadadli Brooklyn' Hoodie, Teal", price: 18500, status: 'active', cat: 'hoodies', fit: '', swap: false,
    imgs: [L('teal-front', '50% 35%'), L('teal-back', '50% 40%')], desc: [HOODIE], details: HOODIE_D },
  { key: 'pink', name: "'Wadadli Brooklyn' Hoodie, Pink", price: 18500, status: 'active', cat: 'hoodies', fit: '', swap: false,
    imgs: [L('pink-front', '50% 35%'), L('pink-back', '50% 40%'), L('pink-detail', '50% 50%')], desc: [HOODIE], details: HOODIE_D },
  { key: 'manifest', name: 'Wadadli x Manifest Running Club Hoodie, Washed Olive Oil', price: 8000, status: 'sold_out', cat: 'hoodies', fit: '', swap: true,
    eyebrow: 'Designed by Wadadli Studio New York',
    imgs: [P('manifest-olive-front'), P('manifest-olive'), L('manifest-olive-front', '50% 30%'), L('manifest-olive-back', '50% 40%')],
    desc: ['Mission: the running club is raising funds to support its runners on their path toward building healthier lifestyles. Proceeds from every hoodie sold go directly toward sponsoring race entries for runners and hosting community-building events.',
      'Why does this matter? For many new runners, the idea of signing up for their first race can feel overwhelming. The process can be confusing, and the confidence to take that first step is not always there. But imagine if your run club community said, "We believe in you." Imagine if your entry into a 5K, 10K, half marathon, or even a marathon was sponsored. Would you start to believe in yourself too? We think so. That simple act of encouragement has the power to change how a person sees themselves and to lay the foundation for a lifelong, healthy lifestyle.',
      'By purchasing a hoodie, you are not only getting a thoughtfully designed, wearable piece of art; you are also uplifting a community that is too often overlooked. Each hoodie is a vote of confidence for you, for your fellow runners, and for the power of community.'],
    details: ['Made in Portugal', 'Subtle oversized fit', 'Fabric: 100% organic cotton', 'Color: Washed Olive Oil & Vintage White', 'Construction: double stitched shoulders and kangaroo pockets', '33oz | 460 GSM | Heavyweight French terry | Unisex | Pre-shrunk'] },
  { key: 'manifest-white', name: 'Wadadli x Manifest Running Club Hoodie, Vintage White', price: 8000, status: 'sold_out', cat: 'hoodies', fit: '', swap: true,
    eyebrow: 'Designed by Wadadli Studio New York',
    imgs: [P('manifest-white-front'), P('manifest-white-back'), L('manifest-white-back', '50% 45%'), L('manifest-white-front', '50% 30%')],
    desc: ['Mission: the running club is raising funds to support its runners on their path toward building healthier lifestyles. Proceeds from every hoodie sold go directly toward sponsoring race entries for runners and hosting community-building events.',
      'Why does this matter? For many new runners, the idea of signing up for their first race can feel overwhelming. The process can be confusing, and the confidence to take that first step is not always there. But imagine if your run club community said, "We believe in you." Imagine if your entry into a 5K, 10K, half marathon, or even a marathon was sponsored. Would you start to believe in yourself too? We think so. That simple act of encouragement has the power to change how a person sees themselves and to lay the foundation for a lifelong, healthy lifestyle.',
      'By purchasing a hoodie, you are not only getting a thoughtfully designed, wearable piece of art; you are also uplifting a community that is too often overlooked. Each hoodie is a vote of confidence for you, for your fellow runners, and for the power of community.'],
    details: ['Made in Portugal', 'Subtle oversized fit', 'Fabric: 100% organic cotton', 'Color: Washed Olive Oil & Vintage White', 'Construction: double stitched shoulders and kangaroo pockets', '33oz | 460 GSM | Heavyweight French terry | Unisex | Pre-shrunk'] },
  { key: 'tote', name: 'Peace & Love Totes', price: 0, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [],
    imgs: [L('tote', '50% 55%')], desc: ['Limited Edition Peace & Love Totes'], details: [] },
  { key: 'denim', name: 'Loose Fit Jeans, Faded Black', price: 0, status: 'coming_soon', cat: 'denim', fit: 'loose', swap: false, sizes: ['26', '28', '30', '32', '34', '36'],
    imgs: [L('denim-front', '50% 80%'), L('denim-angle', '50% 80%'), L('denim-detail', '50% 50%'), L('denim', '50% 50%'), P('denim-flat-front'), P('denim-flat-back'), L('denim-folded', '50% 50%')], desc: ['Coming soon.'], details: [] },
  { key: 'brooklynhat', name: 'Wood Script Trucker Hat', price: 6000, status: 'sold_out', cat: 'hats', fit: '', swap: false, sizes: ['One size'],
    imgs: [P('hat-brooklyn-2'), L('hat-brooklyn-life', '72% 25%'), L('hat-1', '50% 25%'), L('hat-2', '50% 25%'), L('hat-3', '50% 25%')],
    desc: ["5-panel, 3¾\" structured crown 'Wadadli Brooklyn' embroidery trucker mesh cap."], details: ['Fabric: polyester foam front, mesh back', 'Rounded bill', 'Neon orange snap closure'] },
  { key: 'islandhat', name: 'Island Embroidery Hat', price: 6000, status: 'sold_out', cat: 'hats', fit: '', swap: false, sizes: ['One size'],
    imgs: [P('hat-island-2'), L('hat-island-life', '50% 30%')],
    desc: ['5-panel low profile, 3" structured low crown. Wadadli Island embroidery, over 17,000 stitches.'], details: ['Fabric: stone washed two-tone canvas', 'Rounded bill', 'Charcoal and sand', 'Snap closure'] },
  { key: 'poster-nelsons-dockyard', name: "Nelson's Dockyard Poster", price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('nelsons-dockyard')], desc: ["A vintage-style travel poster of Nelson's Dockyard, English Harbour, Saint Paul Parish, Wadadli.", ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-long-bay', name: 'Long Bay Poster', price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('long-bay')], desc: ['A vintage-style travel poster of Long Bay, Saint Philip Parish, Wadadli.', ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-english-harbour', name: 'English Harbour Poster', price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('english-harbour')], desc: ['A vintage-style travel poster of English Harbour, Wadadli.', ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-dickenson-bay', name: 'Dickenson Bay Poster', price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('dickenson-bay')], desc: ['A vintage-style travel poster of Dickenson Bay, Saint John Parish, Wadadli.', ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-willikies', name: 'Willikies Poster', price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('willikies')], desc: ['A vintage-style travel poster of Willikies, Saint Philip Parish, Wadadli.', ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-saint-johns', name: "Saint John's Poster", price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('saint-johns-2')], desc: ["A vintage-style travel poster of Saint John's, Wadadli.", ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-ffryes-beach', name: 'Ffryes Beach Poster', price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('ffryes-beach')], desc: ['A vintage-style travel poster of Ffryes Beach, Saint Mary Parish, Wadadli.', ...POSTER_DESC], details: POSTER_D },
  { key: 'poster-jolly-harbour', name: 'Jolly Harbour Poster', price: 15000, status: 'coming_soon', cat: 'accessories', fit: '', swap: false, sizes: [POSTER_SIZE], weight_oz: 16,
    imgs: [POSTER('jolly-harbour-2')], desc: ['A vintage-style travel poster of Jolly Harbour, Wadadli.', ...POSTER_DESC], details: POSTER_D }
].map((p, i) => Object.assign({ sizes: STD, sold_sizes: [], eyebrow: 'Wadadli Studio New York', weight_oz: p.cat === 'hoodies' ? 40 : (p.cat === 'hats' ? 8 : 10), sort: i }, p));

export const content = {
  diary: [],
  community: [
    { src: '/img/photos/community-denim-jacket.jpg', alt: 'Community member in a denim jacket' },
    { src: '/img/photos/hat-3.jpg', alt: 'Community member in the Wood Script Trucker Hat' },
    { src: '/img/photos/community-teal-selfie.jpg', alt: 'Community member in the teal Wadadli Brooklyn hoodie' },
    { src: '/img/photos/community-mattox.jpg', alt: 'Community member in the Julie Mango tee' },
    { src: '/img/photos/community-green-hat.jpg', alt: 'Community member in the Julie Mango tee and a green hat' },
    { src: '/img/photos/community-mall.jpg', alt: 'Community member in a brown hoodie' }
  ],
  handles: ['tunjiige', 'fitztheworldcitizen', 'princedenaples', 'faizahhughes', 'eontyrellhuntley', 'trayhaggerty', 'caffriecity']
};

export const config = {
  zelle: { name: 'Wadadli Studio', handle: '' },
  shipping: { flat_cents: 800, free_over_cents: 0, pickup: true, pickup_note: 'Pick up at 419 Putnam Avenue, Brooklyn, NY 11216. We\'ll email you when your order is ready. Bring your order code.' },
  points: { signup_bonus: 50, earn_per_dollar: 1, w_per_dollar: 20 },
  tax_bps: 0,
  hold_hours: 48,
  instagram: 'https://www.instagram.com/wadadlinewyork',
  policy: [
    'This item ships Standard Ground via FedEx or UPS, based on delivery location, with an estimated shipping time of 3–5 business days. DHL or USPS final delivery, where applicable, is estimated to arrive in 5–10 business days. In rare cases, delays at the warehouse or carrier can extend that timeframe.',
    'Expedited shipping: some items may need additional processing time and might not meet the holiday cutoff, even with expedited shipping. Any specific shipping disclaimers will be noted on the product page.',
    'Made-to-order: products ship based on the production timeframe stated on the product page.',
    'Returns: we offer a 30-day return window for eligible merchandise. Exclusions apply. Refunds are issued as a Wadadli Studio e-gift card for use on Wadadli.shop, excluding the original shipping cost. An $8 restocking fee is deducted from your refund. Items marked Final Sale are non-refundable.'
  ]
};
