import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { getDatabaseConfig } from "../packages/config/dist/index.js";
import { createDatabase, generateUuidV7 } from "../packages/db/dist/index.js";
import { CollectionService, ProductService } from "../modules/products/dist/index.js";
import { ShippingService } from "../modules/shipping/dist/index.js";
import { StoreService } from "../modules/stores/dist/index.js";
import { getPaletteColors } from "../modules/stores/dist/domain/landing-page.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function loadRootEnv() {
  const envPath = path.join(repoRoot, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([^#=\s]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

const ORG_NAME = "VoltCraft Tech Pvt. Ltd.";
const STORE_NAME = "VoltCraft Electronics";
const STORE_SLUG = "voltcraft-gadgets";
const ELECTRONICS_STORE_TYPE_ID = "9078eb2f-c453-4e8a-b046-6ab2c187be14";
const GROWTH_PLAN_ID = "a0000000-0000-4000-8000-000000000002";

const VERIFIED_IMAGES = {
  headphonesAnc:
    "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=85",
  headphonesMinimal:
    "https://images.pexels.com/photos/7772548/pexels-photo-7772548.jpeg?auto=compress&cs=tinysrgb&w=1200",
  headphonesClassic:
    "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=85",
  headphonesStudio:
    "https://images.pexels.com/photos/5650531/pexels-photo-5650531.jpeg?auto=compress&cs=tinysrgb&w=1200",
  earbudsFlatlay:
    "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1200&q=85",
  earbudsBlack:
    "https://images.pexels.com/photos/33797659/pexels-photo-33797659/free-photo-of-black-wireless-earbuds-on-yellow-background.jpeg?auto=compress&cs=tinysrgb&w=1200",
  earbudsWhite:
    "https://images.pexels.com/photos/32940455/pexels-photo-32940455/free-photo-of-minimalist-white-earbuds-case-on-red-background.jpeg?auto=compress&cs=tinysrgb&w=1200",
  speakerJbl:
    "https://images.pexels.com/photos/4917455/pexels-photo-4917455.jpeg?auto=compress&cs=tinysrgb&w=1200",
  speakerDock:
    "https://images.pexels.com/photos/374110/pexels-photo-374110.jpeg?auto=compress&cs=tinysrgb&w=1200",
  speakerStudio:
    "https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=1200&q=85",
  speakerBookshelf:
    "https://images.pexels.com/photos/19482595/pexels-photo-19482595/free-photo-of-a-computer-and-a-speaker-set-on-the-desk.jpeg?auto=compress&cs=tinysrgb&w=1200",
  speakerPocket:
    "https://images.pexels.com/photos/9842750/pexels-photo-9842750.jpeg?auto=compress&cs=tinysrgb&w=1200",
  speakerPair:
    "https://images.pexels.com/photos/191877/pexels-photo-191877.jpeg?auto=compress&cs=tinysrgb&w=1200",
  monitor4k:
    "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1200&q=85",
  monitorCurved:
    "https://images.pexels.com/photos/7858742/pexels-photo-7858742.jpeg?auto=compress&cs=tinysrgb&w=1200",
  monitorNeonSetup:
    "https://images.pexels.com/photos/7862493/pexels-photo-7862493.jpeg?auto=compress&cs=tinysrgb&w=1200",
  monitorCreator:
    "https://images.pexels.com/photos/7031694/pexels-photo-7031694.jpeg?auto=compress&cs=tinysrgb&w=1200",
  monitorStudio:
    "https://images.pexels.com/photos/28955773/pexels-photo-28955773.jpeg?auto=compress&cs=tinysrgb&w=1200",
  keyboardCustom:
    "https://images.unsplash.com/photo-1635987374472-f0cb49fdc47a?auto=format&fit=crop&w=1200&q=85",
  keyboardAmber:
    "https://images.unsplash.com/photo-1520092352425-9699926a9b0b?auto=format&fit=crop&w=1200&q=85",
  keyboardRgb:
    "https://images.pexels.com/photos/735911/pexels-photo-735911.jpeg?auto=compress&cs=tinysrgb&w=1200",
  keyboardLowProfile:
    "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1200&q=85",
  pendriveDualUsbc:
    "https://images.pexels.com/photos/10336136/pexels-photo-10336136/free-photo-of-high-quality-close-up-of-a-dual-usb-c-and-usb-.jpeg?auto=compress&cs=tinysrgb&w=1200",
  pendrivePort:
    "https://images.pexels.com/photos/20123832/pexels-photo-20123832/free-photo-of-inserting-the-pendrive-into-the-laptop-usb-port.jpeg?auto=compress&cs=tinysrgb&w=1200",
  pendriveSilver:
    "https://images.pexels.com/photos/35771728/pexels-photo-35771728/free-photo-of-vintage-photos-and-usb-drive-for-digital-archiving.jpeg?auto=compress&cs=tinysrgb&w=1200",
  pendriveUsbA:
    "https://images.pexels.com/photos/4219867/pexels-photo-4219867.jpeg?auto=compress&cs=tinysrgb&w=1200",
  ssdPocket:
    "https://images.pexels.com/photos/2942361/pexels-photo-2942361.jpeg?auto=compress&cs=tinysrgb&w=1200",
  ssdBlueLaptop:
    "https://images.pexels.com/photos/15882042/pexels-photo-15882042/free-photo-of-portable-laptop-power-bank.jpeg?auto=compress&cs=tinysrgb&w=1200",
  ssdMultiDesk:
    "https://images.pexels.com/photos/40097767/pexels-photo-40097767/free-photo-of-organized-desk-with-external-storage-devices.jpeg?auto=compress&cs=tinysrgb&w=1200",
  mousePro:
    "https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=1200&q=85",
  mouseSetup:
    "https://images.pexels.com/photos/28993064/pexels-photo-28993064.jpeg?auto=compress&cs=tinysrgb&w=1200",
  powerBankMetal:
    "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=1200&q=85",
  powerBankDesk:
    "https://images.pexels.com/photos/8325381/pexels-photo-8325381.jpeg?auto=compress&cs=tinysrgb&w=1200",
  chargerDualPort:
    "https://images.pexels.com/photos/35921904/pexels-photo-35921904/free-photo-of-efficient-white-dual-port-charger-on-wood-surface.jpeg?auto=compress&cs=tinysrgb&w=1200",
  chargerMultiKit:
    "https://images.pexels.com/photos/4072683/pexels-photo-4072683.jpeg?auto=compress&cs=tinysrgb&w=1200",
};

const DEPARTMENTS = [
  { key: "headphones", name: "Headphones", slug: "headphones", position: 0 },
  { key: "speakers", name: "Bluetooth Speakers", slug: "bluetooth-speakers", position: 1 },
  { key: "monitors", name: "Monitors", slug: "monitors", position: 2 },
  { key: "keyboards", name: "Keyboards", slug: "keyboards", position: 3 },
  { key: "pendrives", name: "Pendrives & USB Storage", slug: "pendrives-usb-storage", position: 4 },
  { key: "ssds", name: "External SSDs & Drives", slug: "external-ssds-drives", position: 5 },
  { key: "mice", name: "Mice & Desk Accessories", slug: "mice-desk-accessories", position: 6 },
  { key: "power", name: "Chargers & Power", slug: "chargers-power", position: 7 },
];

const COLLECTIONS_DATA = [
  {
    key: "headphones",
    title: "Headphones & Personal Audio",
    slug: "headphones",
    description: "Active noise-cancelling over-ear headphones, studio monitors, and low-latency wireless earbuds.",
    imageUrl: VERIFIED_IMAGES.headphonesAnc,
  },
  {
    key: "speakers",
    title: "Bluetooth Speakers",
    slug: "bluetooth-speakers",
    description: "IP67 rugged outdoor speakers, crisp 360-degree portable acoustics, and Hi-Fi studio monitors.",
    imageUrl: VERIFIED_IMAGES.speakerJbl,
  },
  {
    key: "monitors",
    title: "Monitors & Displays",
    slug: "monitors",
    description: "Factory-calibrated 4K USB-C workstations and high-refresh curved ultrawide gaming panels.",
    imageUrl: VERIFIED_IMAGES.monitorCurved,
  },
  {
    key: "keyboards",
    title: "Mechanical Keyboards",
    slug: "keyboards",
    description: "Hot-swappable CNC aluminum boards, tri-mode low-profile keyboards, and full-size RGB decks.",
    imageUrl: VERIFIED_IMAGES.keyboardCustom,
  },
  {
    key: "storage",
    title: "Pendrives & Portable Storage",
    slug: "pendrives-storage",
    description: "Dual USB-C & USB-A metal flash drives and shock-resistant NVMe SSDs from 32GB up to 4TB.",
    imageUrl: VERIFIED_IMAGES.ssdMultiDesk,
  },
  {
    key: "desk-gear",
    title: "Mice, Chargers & Desk Gear",
    slug: "desk-gear-power",
    description: "Ultra-light 8K polling wireless mice, 100W GaN wall adapters, and PD laptop power banks.",
    imageUrl: VERIFIED_IMAGES.chargerDualPort,
  },
  {
    key: "featured",
    title: "Flagship & Featured Tech",
    slug: "featured-tech",
    description: "Editor-selected hardware standouts built for creators, engineers, and audiophiles.",
    imageUrl: VERIFIED_IMAGES.monitor4k,
  },
];

function buildProductsCatalog(types, categories, collections) {
  const col = (keys) => keys.map((k) => collections[k].id);

  return [
    // --- HEADPHONES (4 products) ---
    {
      title: "Aether ANC Pro Wireless Headphones",
      slug: "aether-anc-pro-wireless-headphones",
      description:
        "Flagship hybrid active noise-cancelling over-ear headphones with 40mm beryllium-coated drivers, multipoint Bluetooth 5.4, LDAC lossless audio, and up to 50 hours of continuous battery life on a single USB-C charge.",
      dept: "headphones",
      collectionKeys: ["headphones", "featured"],
      tags: ["headphones", "anc", "bluetooth", "wireless", "hi-res"],
      media: [
        { url: VERIFIED_IMAGES.headphonesAnc, altText: "Aether ANC Pro Wireless Headphones top-down desk view" },
        { url: VERIFIED_IMAGES.headphonesMinimal, altText: "Aether ANC Pro Wireless Headphones studio front profile" },
      ],
      options: [
        { name: "Color", values: ["Obsidian Black", "Titanium Silver", "Midnight Blue"] },
        { name: "Edition", values: ["Standard Edition", "Studio Bundle + Flight Case"] },
      ],
      variants: [
        { opt1: "Obsidian Black", opt2: "Standard Edition", sku: "VC-AETH-BLK-STD", price: 1499900, compareAtPrice: 1799900, stock: 34 },
        { opt1: "Obsidian Black", opt2: "Studio Bundle + Flight Case", sku: "VC-AETH-BLK-BND", price: 1699900, compareAtPrice: 1999900, stock: 18 },
        { opt1: "Titanium Silver", opt2: "Standard Edition", sku: "VC-AETH-SLV-STD", price: 1499900, compareAtPrice: 1799900, stock: 26 },
        { opt1: "Titanium Silver", opt2: "Studio Bundle + Flight Case", sku: "VC-AETH-SLV-BND", price: 1699900, compareAtPrice: 1999900, stock: 14 },
        { opt1: "Midnight Blue", opt2: "Standard Edition", sku: "VC-AETH-BLU-STD", price: 1549900, compareAtPrice: 1849900, stock: 20 },
        { opt1: "Midnight Blue", opt2: "Studio Bundle + Flight Case", sku: "VC-AETH-BLU-BND", price: 1749900, compareAtPrice: 2049900, stock: 12 },
      ],
    },
    {
      title: "SonicAir Classic Over-Ear Wireless Headphones",
      slug: "sonicair-classic-wireless-headphones",
      description:
        "Featherweight memory-foam wireless headphones tuned for warm acoustic clarity, low-latency USB-C fast charging (10 minutes for 5 hours playback), and foldable alloy hinges for effortless travel.",
      dept: "headphones",
      collectionKeys: ["headphones"],
      tags: ["headphones", "wireless", "travel", "audio"],
      media: [
        { url: VERIFIED_IMAGES.headphonesClassic, altText: "SonicAir Classic Over-Ear Wireless Headphones" },
        { url: VERIFIED_IMAGES.headphonesMinimal, altText: "SonicAir Classic clean silhouette" },
      ],
      options: [
        { name: "Color", values: ["Matte Onyx", "Sandstone Gold"] },
        { name: "Connectivity", values: ["Bluetooth 5.3", "Bluetooth + 3.5mm Pro Cable"] },
      ],
      variants: [
        { opt1: "Matte Onyx", opt2: "Bluetooth 5.3", sku: "VC-SONIC-ONX-BT", price: 699900, compareAtPrice: 899900, stock: 48 },
        { opt1: "Matte Onyx", opt2: "Bluetooth + 3.5mm Pro Cable", sku: "VC-SONIC-ONX-PR", price: 749900, compareAtPrice: 949900, stock: 29 },
        { opt1: "Sandstone Gold", opt2: "Bluetooth 5.3", sku: "VC-SONIC-GLD-BT", price: 719900, compareAtPrice: 899900, stock: 22 },
        { opt1: "Sandstone Gold", opt2: "Bluetooth + 3.5mm Pro Cable", sku: "VC-SONIC-GLD-PR", price: 769900, compareAtPrice: 949900, stock: 19 },
      ],
    },
    {
      title: "PulsePods Studio ANC Wireless Earbuds",
      slug: "pulsepods-studio-anc-earbuds",
      description:
        "Precision-molded true wireless earbuds featuring 48dB adaptive noise cancellation, dual planar-dynamic acoustics, IPX5 sweat resistance, and pocketable PocketCharge case with 36 hours total playtime.",
      dept: "headphones",
      collectionKeys: ["headphones", "featured"],
      tags: ["earbuds", "tws", "anc", "wireless", "headphones"],
      media: [
        { url: VERIFIED_IMAGES.earbudsFlatlay, altText: "PulsePods Studio ANC Wireless Earbuds and charging cases" },
        { url: VERIFIED_IMAGES.earbudsBlack, altText: "PulsePods Studio Graphite earbuds detail" },
        { url: VERIFIED_IMAGES.earbudsWhite, altText: "PulsePods Studio Arctic White Qi case" },
      ],
      options: [
        { name: "Color", values: ["Graphite", "Arctic White", "Obsidian"] },
        { name: "Charging Case", values: ["USB-C Standard Case", "Qi Wireless Mag-Case"] },
      ],
      variants: [
        { opt1: "Graphite", opt2: "USB-C Standard Case", sku: "VC-PODS-GRP-STD", price: 449900, compareAtPrice: 599900, stock: 65 },
        { opt1: "Graphite", opt2: "Qi Wireless Mag-Case", sku: "VC-PODS-GRP-QI", price: 529900, compareAtPrice: 679900, stock: 42 },
        { opt1: "Arctic White", opt2: "USB-C Standard Case", sku: "VC-PODS-WHT-STD", price: 449900, compareAtPrice: 599900, stock: 54 },
        { opt1: "Arctic White", opt2: "Qi Wireless Mag-Case", sku: "VC-PODS-WHT-QI", price: 529900, compareAtPrice: 679900, stock: 31 },
        { opt1: "Obsidian", opt2: "USB-C Standard Case", sku: "VC-PODS-OBS-STD", price: 469900, compareAtPrice: 599900, stock: 38 },
        { opt1: "Obsidian", opt2: "Qi Wireless Mag-Case", sku: "VC-PODS-OBS-QI", price: 549900, compareAtPrice: 679900, stock: 24 },
      ],
    },
    {
      title: "VoltStudio Reference Wired Monitor Headphones",
      slug: "voltstudio-reference-wired-headphones",
      description:
        "Closed-back professional studio reference headphones built for mixing, mastering, and critical listening. Features flat neutral frequency response, replaceable velour earpads, and gold-plated 6.35mm adapter.",
      dept: "headphones",
      collectionKeys: ["headphones"],
      tags: ["studio headphones", "wired", "monitoring", "audio"],
      media: [
        { url: VERIFIED_IMAGES.headphonesStudio, altText: "VoltStudio Reference Wired Monitor Headphones on studio rack" },
      ],
      options: [
        { name: "Impedance", values: ["80 Ohm Studio", "250 Ohm Mastering"] },
        { name: "Cable", values: ["Coiled 3.0m Pro", "Braided Straight 1.8m"] },
      ],
      variants: [
        { opt1: "80 Ohm Studio", opt2: "Coiled 3.0m Pro", sku: "VC-VSTD-80-CL", price: 899900, compareAtPrice: 1099900, stock: 25 },
        { opt1: "80 Ohm Studio", opt2: "Braided Straight 1.8m", sku: "VC-VSTD-80-ST", price: 899900, compareAtPrice: 1099900, stock: 21 },
        { opt1: "250 Ohm Mastering", opt2: "Coiled 3.0m Pro", sku: "VC-VSTD-250-CL", price: 1049900, compareAtPrice: 1249900, stock: 16 },
        { opt1: "250 Ohm Mastering", opt2: "Braided Straight 1.8m", sku: "VC-VSTD-250-ST", price: 1049900, compareAtPrice: 1249900, stock: 15 },
      ],
    },

    // --- BLUETOOTH SPEAKERS (3 products) ---
    {
      title: "BoomPulse 360 Waterproof Bluetooth Speaker",
      slug: "boompulse-360-waterproof-bluetooth-speaker",
      description:
        "Rugged IP67 dustproof and waterproof portable cylinder speaker engineered with dual passive bass radiators, PartyBoost stereo pairing, powerbank reverse USB-C out, and 24-hour endurance.",
      dept: "speakers",
      collectionKeys: ["speakers", "featured"],
      tags: ["bluetooth speaker", "waterproof", "portable", "outdoor"],
      media: [
        { url: VERIFIED_IMAGES.speakerJbl, altText: "BoomPulse 360 Waterproof Bluetooth Speaker matte barrel" },
        { url: VERIFIED_IMAGES.speakerDock, altText: "BoomPulse 360 outdoor portable playback" },
      ],
      options: [
        { name: "Output Power", values: ["30W Compact", "50W Outdoor Boom"] },
        { name: "Color", values: ["Matte Carbon", "Forest Teal"] },
      ],
      variants: [
        { opt1: "30W Compact", opt2: "Matte Carbon", sku: "VC-BOOM-30-CRB", price: 549900, compareAtPrice: 699900, stock: 50 },
        { opt1: "30W Compact", opt2: "Forest Teal", sku: "VC-BOOM-30-TEL", price: 549900, compareAtPrice: 699900, stock: 34 },
        { opt1: "50W Outdoor Boom", opt2: "Matte Carbon", sku: "VC-BOOM-50-CRB", price: 799900, compareAtPrice: 949900, stock: 28 },
        { opt1: "50W Outdoor Boom", opt2: "Forest Teal", sku: "VC-BOOM-50-TEL", price: 799900, compareAtPrice: 949900, stock: 19 },
      ],
    },
    {
      title: "AcousticOne Studio Bookshelf Bluetooth Speakers",
      slug: "acousticones-studio-bookshelf-speakers",
      description:
        "Powered near-field monitor speaker pair crafted in resonant-damped MDF cabinetry with silk-dome tweeters, 80W RMS Class-D amplification, optical DAC input, and lossless AptX HD Bluetooth.",
      dept: "speakers",
      collectionKeys: ["speakers", "featured"],
      tags: ["speakers", "studio monitor", "bluetooth", "hifi", "desktop"],
      media: [
        { url: VERIFIED_IMAGES.speakerStudio, altText: "AcousticOne Studio Bookshelf Bluetooth Speaker closeup" },
        { url: VERIFIED_IMAGES.speakerBookshelf, altText: "AcousticOne Walnut Desktop Bookshelf Setup" },
      ],
      options: [
        { name: "Finish", values: ["Satin Black", "Warm Walnut"] },
        { name: "Input Mode", values: ["Bluetooth 5.3 + Optical", "Pro Balanced TRS + BT"] },
      ],
      variants: [
        { opt1: "Satin Black", opt2: "Bluetooth 5.3 + Optical", sku: "VC-ACOU-BLK-OPT", price: 1299900, compareAtPrice: 1549900, stock: 22 },
        { opt1: "Satin Black", opt2: "Pro Balanced TRS + BT", sku: "VC-ACOU-BLK-TRS", price: 1499900, compareAtPrice: 1749900, stock: 14 },
        { opt1: "Warm Walnut", opt2: "Bluetooth 5.3 + Optical", sku: "VC-ACOU-WLN-OPT", price: 1349900, compareAtPrice: 1599900, stock: 18 },
        { opt1: "Warm Walnut", opt2: "Pro Balanced TRS + BT", sku: "VC-ACOU-WLN-TRS", price: 1549900, compareAtPrice: 1799900, stock: 11 },
      ],
    },
    {
      title: "PocketBass Mini Acoustic Fabric Bluetooth Speaker",
      slug: "pocketbass-mini-bluetooth-speaker",
      description:
        "Palm-sized woven acoustic wireless speaker built for desks, bedside tables, and weekend bags. Delivers punchy mid-bass, hands-free conference microphone array, and magnetic mount ring.",
      dept: "speakers",
      collectionKeys: ["speakers"],
      tags: ["bluetooth speaker", "mini speaker", "wireless", "portable"],
      media: [
        { url: VERIFIED_IMAGES.speakerPocket, altText: "PocketBass Mini woven fabric speaker" },
        { url: VERIFIED_IMAGES.speakerPair, altText: "PocketBass stereo speaker desk alignment" },
      ],
      options: [
        { name: "Color", values: ["Sand Dune", "Charcoal", "Midnight Black"] },
        { name: "Pack", values: ["Single Unit", "Stereo TWS Pair"] },
      ],
      variants: [
        { opt1: "Sand Dune", opt2: "Single Unit", sku: "VC-PBAS-SND-1", price: 249900, compareAtPrice: 329900, stock: 60 },
        { opt1: "Sand Dune", opt2: "Stereo TWS Pair", sku: "VC-PBAS-SND-2", price: 469900, compareAtPrice: 649900, stock: 25 },
        { opt1: "Charcoal", opt2: "Single Unit", sku: "VC-PBAS-CHR-1", price: 249900, compareAtPrice: 329900, stock: 52 },
        { opt1: "Charcoal", opt2: "Stereo TWS Pair", sku: "VC-PBAS-CHR-2", price: 469900, compareAtPrice: 649900, stock: 22 },
        { opt1: "Midnight Black", opt2: "Single Unit", sku: "VC-PBAS-BLK-1", price: 249900, compareAtPrice: 329900, stock: 45 },
        { opt1: "Midnight Black", opt2: "Stereo TWS Pair", sku: "VC-PBAS-BLK-2", price: 469900, compareAtPrice: 649900, stock: 20 },
      ],
    },

    // --- MONITORS (3 products) ---
    {
      title: "LumenView 4K IPS USB-C Productivity Monitor",
      slug: "lumenview-4k-ips-usbc-monitor",
      description:
        "Razor-sharp 4K UHD IPS anti-glare display with 99% DCI-P3 coverage, single-cable 90W USB-C power delivery, hardware KVM switch, and height-adjustable pivot aluminum stand.",
      dept: "monitors",
      collectionKeys: ["monitors", "featured"],
      tags: ["monitor", "4k", "ips", "usb-c", "display"],
      media: [
        { url: VERIFIED_IMAGES.monitor4k, altText: "LumenView 4K IPS USB-C Monitor minimalist aluminum stand" },
        { url: VERIFIED_IMAGES.monitorCreator, altText: "LumenView 4K IPS color precision screen" },
      ],
      options: [
        { name: "Screen Size", values: ["27 Inch 4K", "32 Inch 4K"] },
        { name: "Stand Edition", values: ["Ergonomic Pivot Stand", "Pro USB-C Hub Stand"] },
      ],
      variants: [
        { opt1: "27 Inch 4K", opt2: "Ergonomic Pivot Stand", sku: "VC-LUM-27-ERG", price: 2999900, compareAtPrice: 3499900, stock: 18 },
        { opt1: "27 Inch 4K", opt2: "Pro USB-C Hub Stand", sku: "VC-LUM-27-HUB", price: 3399900, compareAtPrice: 3899900, stock: 14 },
        { opt1: "32 Inch 4K", opt2: "Ergonomic Pivot Stand", sku: "VC-LUM-32-ERG", price: 3899900, compareAtPrice: 4399900, stock: 12 },
        { opt1: "32 Inch 4K", opt2: "Pro USB-C Hub Stand", sku: "VC-LUM-32-HUB", price: 4299900, compareAtPrice: 4799900, stock: 9 },
      ],
    },
    {
      title: "ApexCurve 34-Inch Ultrawide Curved Monitor",
      slug: "apexcurve-34-ultrawide-curved-monitor",
      description:
        "21:9 WQHD (3440x1440) 1500R curved gaming and multitasking display engineered for zero motion blur, 0.5ms MPRT response, FreeSync Premium Pro / G-Sync compatibility, and ambient bias lighting.",
      dept: "monitors",
      collectionKeys: ["monitors", "featured"],
      tags: ["monitor", "ultrawide", "curved", "gaming", "high-refresh"],
      media: [
        { url: VERIFIED_IMAGES.monitorCurved, altText: "ApexCurve 34-inch Ultrawide Curved Monitor desk view" },
        { url: VERIFIED_IMAGES.monitorNeonSetup, altText: "ApexCurve gaming setup workstation" },
      ],
      options: [
        { name: "Panel Refresh Rate", values: ["144Hz Fast IPS", "180Hz Nano IPS", "240Hz QD-OLED"] },
        { name: "Chassis Finish", values: ["Stealth Black", "Titanium Trim"] },
      ],
      variants: [
        { opt1: "144Hz Fast IPS", opt2: "Stealth Black", sku: "VC-APEX-144-BLK", price: 3699900, compareAtPrice: 4299900, stock: 16 },
        { opt1: "144Hz Fast IPS", opt2: "Titanium Trim", sku: "VC-APEX-144-TIT", price: 3799900, compareAtPrice: 4399900, stock: 11 },
        { opt1: "180Hz Nano IPS", opt2: "Stealth Black", sku: "VC-APEX-180-BLK", price: 4499900, compareAtPrice: 4999900, stock: 14 },
        { opt1: "180Hz Nano IPS", opt2: "Titanium Trim", sku: "VC-APEX-180-TIT", price: 4599900, compareAtPrice: 5099900, stock: 9 },
        { opt1: "240Hz QD-OLED", opt2: "Stealth Black", sku: "VC-APEX-240-BLK", price: 6899900, compareAtPrice: 7499900, stock: 7 },
        { opt1: "240Hz QD-OLED", opt2: "Titanium Trim", sku: "VC-APEX-240-TIT", price: 6999900, compareAtPrice: 7599900, stock: 5 },
      ],
    },
    {
      title: "ChromaPro 32-Inch Factory Calibrated Studio Monitor",
      slug: "chromapro-32-factory-calibrated-monitor",
      description:
        "Reference creative workstation monitor pre-calibrated at Delta-E < 1 with magnetic shading hood option, DisplayHDR 600 certification, dual DisplayPort 1.4, and SD UHS-II reader integrated into bezel.",
      dept: "monitors",
      collectionKeys: ["monitors"],
      tags: ["monitor", "creator", "color-accurate", "studio", "4k"],
      media: [
        { url: VERIFIED_IMAGES.monitorCreator, altText: "ChromaPro 32-inch Creator Monitor editing interface" },
        { url: VERIFIED_IMAGES.monitorStudio, altText: "ChromaPro mastering console workstation" },
      ],
      options: [
        { name: "Color Suite", values: ["Standard Anti-Glare", "Nano-Texture Matte + Hood"] },
        { name: "Resolution", values: ["4K UHD 60Hz", "5K Studio 60Hz"] },
      ],
      variants: [
        { opt1: "Standard Anti-Glare", opt2: "4K UHD 60Hz", sku: "VC-CHR-STD-4K", price: 5199900, compareAtPrice: 5699900, stock: 10 },
        { opt1: "Standard Anti-Glare", opt2: "5K Studio 60Hz", sku: "VC-CHR-STD-5K", price: 6499900, compareAtPrice: 6999900, stock: 7 },
        { opt1: "Nano-Texture Matte + Hood", opt2: "4K UHD 60Hz", sku: "VC-CHR-NANO-4K", price: 5699900, compareAtPrice: 6199900, stock: 8 },
        { opt1: "Nano-Texture Matte + Hood", opt2: "5K Studio 60Hz", sku: "VC-CHR-NANO-5K", price: 6999900, compareAtPrice: 7599900, stock: 5 },
      ],
    },

    // --- KEYBOARDS (3 products) ---
    {
      title: "TactilePro 75% Hot-Swap Aluminum Mechanical Keyboard",
      slug: "tactilepro-75-hot-swap-mechanical-keyboard",
      description:
        "CNC-machined gasket-mount 75% mechanical keyboard with double-shot PBT keycaps, hot-swappable south-facing sockets, QMK/VIA custom firmware, tri-mode 2.4GHz/Bluetooth/USB-C, and 4000mAh battery.",
      dept: "keyboards",
      collectionKeys: ["keyboards", "featured"],
      tags: ["keyboard", "mechanical", "hot-swap", "wireless", "qmk"],
      media: [
        { url: VERIFIED_IMAGES.keyboardCustom, altText: "TactilePro 75% Mechanical Keyboard with custom PBT keycaps" },
        { url: VERIFIED_IMAGES.keyboardAmber, altText: "TactilePro backlit switches angle" },
      ],
      options: [
        { name: "Switch Type", values: ["Red Linear", "Brown Tactile", "Banana Heavy Tactile"] },
        { name: "Chassis Color", values: ["Arctic White + Red Accent", "Obsidian Gray"] },
      ],
      variants: [
        { opt1: "Red Linear", opt2: "Arctic White + Red Accent", sku: "VC-TP75-RED-WHT", price: 799900, compareAtPrice: 949900, stock: 30 },
        { opt1: "Red Linear", opt2: "Obsidian Gray", sku: "VC-TP75-RED-GRY", price: 799900, compareAtPrice: 949900, stock: 26 },
        { opt1: "Brown Tactile", opt2: "Arctic White + Red Accent", sku: "VC-TP75-BRN-WHT", price: 799900, compareAtPrice: 949900, stock: 32 },
        { opt1: "Brown Tactile", opt2: "Obsidian Gray", sku: "VC-TP75-BRN-GRY", price: 799900, compareAtPrice: 949900, stock: 28 },
        { opt1: "Banana Heavy Tactile", opt2: "Arctic White + Red Accent", sku: "VC-TP75-BAN-WHT", price: 849900, compareAtPrice: 999900, stock: 19 },
        { opt1: "Banana Heavy Tactile", opt2: "Obsidian Gray", sku: "VC-TP75-BAN-GRY", price: 849900, compareAtPrice: 999900, stock: 16 },
      ],
    },
    {
      title: "SpectraRGB Mechanical Gaming Keyboard",
      slug: "spectrargb-mechanical-gaming-keyboard",
      description:
        "Esports-grade 8000Hz wired + 2.4GHz wireless mechanical deck with per-key addressable North-facing RGB, lubricated factory stabilizers, sound-dampening IXPE switch pads, and detachable paracord USB-C.",
      dept: "keyboards",
      collectionKeys: ["keyboards"],
      tags: ["keyboard", "rgb", "gaming", "mechanical"],
      media: [
        { url: VERIFIED_IMAGES.keyboardRgb, altText: "SpectraRGB Mechanical Gaming Keyboard illuminated keys" },
        { url: VERIFIED_IMAGES.keyboardAmber, altText: "SpectraRGB per-key backlit detail" },
      ],
      options: [
        { name: "Layout", values: ["TKL 87-Key", "Full Size 104-Key"] },
        { name: "Switch Type", values: ["Rapid Trigger Magnetic", "Linear Speed Silver"] },
      ],
      variants: [
        { opt1: "TKL 87-Key", opt2: "Rapid Trigger Magnetic", sku: "VC-SPEC-TKL-MAG", price: 899900, compareAtPrice: 1099900, stock: 24 },
        { opt1: "TKL 87-Key", opt2: "Linear Speed Silver", sku: "VC-SPEC-TKL-SLV", price: 599900, compareAtPrice: 749900, stock: 40 },
        { opt1: "Full Size 104-Key", opt2: "Rapid Trigger Magnetic", sku: "VC-SPEC-104-MAG", price: 979900, compareAtPrice: 1179900, stock: 18 },
        { opt1: "Full Size 104-Key", opt2: "Linear Speed Silver", sku: "VC-SPEC-104-SLV", price: 669900, compareAtPrice: 799900, stock: 33 },
      ],
    },
    {
      title: "AirType Slim Wireless Productivity Keyboard",
      slug: "airtype-slim-wireless-productivity-keyboard",
      description:
        "Whisper-quiet anodized aluminum slim wireless keyboard supporting instant switching across 3 paired macOS, Windows, and iPadOS devices, crafted with scissor-switch key stability and 6-month battery endurance.",
      dept: "keyboards",
      collectionKeys: ["keyboards", "desk-gear"],
      tags: ["keyboard", "wireless", "slim", "mac", "office"],
      media: [
        { url: VERIFIED_IMAGES.keyboardLowProfile, altText: "AirType Slim Wireless Aluminum Keyboard overhead shot" },
      ],
      options: [
        { name: "OS Keycaps", values: ["Universal Mac + Win", "Minimal White ISO"] },
        { name: "Finish", values: ["Silver Frost", "Space Graphite"] },
      ],
      variants: [
        { opt1: "Universal Mac + Win", opt2: "Silver Frost", sku: "VC-AIRT-UNI-SLV", price: 499900, compareAtPrice: 599900, stock: 44 },
        { opt1: "Universal Mac + Win", opt2: "Space Graphite", sku: "VC-AIRT-UNI-GRP", price: 499900, compareAtPrice: 599900, stock: 37 },
        { opt1: "Minimal White ISO", opt2: "Silver Frost", sku: "VC-AIRT-ISO-SLV", price: 519900, compareAtPrice: 619900, stock: 22 },
        { opt1: "Minimal White ISO", opt2: "Space Graphite", sku: "VC-AIRT-ISO-GRP", price: 519900, compareAtPrice: 619900, stock: 19 },
      ],
    },

    // --- PENDRIVES & USB FLASH DRIVES (3 storage-rich products) ---
    {
      title: "FlashVault Dual USB-C & USB-A Metal Pendrive",
      slug: "flashvault-dual-usbc-usba-metal-pendrive",
      description:
        "All-metal swivel OTG pendrive featuring native reversible USB-C 3.2 Gen 2 and USB-A 3.2 connectors with sustained 420MB/s read speeds. Seamlessly transfer 4K footage between laptops, phones, tablets, and studio desktops.",
      dept: "pendrives",
      collectionKeys: ["storage", "featured"],
      tags: ["pendrive", "usb flash drive", "usb-c", "otg", "storage"],
      media: [
        { url: VERIFIED_IMAGES.pendriveDualUsbc, altText: "FlashVault Dual USB-C and USB-A Metal Pendrive macro view" },
        { url: VERIFIED_IMAGES.pendrivePort, altText: "FlashVault Pendrive plugged into laptop USB port" },
      ],
      options: [
        { name: "Storage", values: ["64GB", "128GB", "256GB", "512GB"] },
        { name: "Finish", values: ["Brushed Titanium", "Matte Black"] },
      ],
      variants: [
        { opt1: "64GB", opt2: "Brushed Titanium", sku: "VC-FVLT-64-TIT", price: 79900, compareAtPrice: 99900, stock: 110 },
        { opt1: "64GB", opt2: "Matte Black", sku: "VC-FVLT-64-BLK", price: 79900, compareAtPrice: 99900, stock: 95 },
        { opt1: "128GB", opt2: "Brushed Titanium", sku: "VC-FVLT-128-TIT", price: 129900, compareAtPrice: 159900, stock: 90 },
        { opt1: "128GB", opt2: "Matte Black", sku: "VC-FVLT-128-BLK", price: 129900, compareAtPrice: 159900, stock: 84 },
        { opt1: "256GB", opt2: "Brushed Titanium", sku: "VC-FVLT-256-TIT", price: 219900, compareAtPrice: 269900, stock: 68 },
        { opt1: "256GB", opt2: "Matte Black", sku: "VC-FVLT-256-BLK", price: 219900, compareAtPrice: 269900, stock: 58 },
        { opt1: "512GB", opt2: "Brushed Titanium", sku: "VC-FVLT-512-TIT", price: 399900, compareAtPrice: 469900, stock: 40 },
        { opt1: "512GB", opt2: "Matte Black", sku: "VC-FVLT-512-BLK", price: 399900, compareAtPrice: 469900, stock: 34 },
      ],
    },
    {
      title: "PocketSwift High-Speed USB 3.2 Compact Pendrive",
      slug: "pocketswift-usb32-compact-pendrive",
      description:
        "Keychain-ready unibody alloy flash drive engineered to stay plugged cleanly into ultrabooks, car audio decks, and smart TVs. Water-resistant encapsulated COB flash chip keeps backups safe everywhere.",
      dept: "pendrives",
      collectionKeys: ["storage"],
      tags: ["pendrive", "thumb drive", "usb 3.2", "storage"],
      media: [
        { url: VERIFIED_IMAGES.pendriveSilver, altText: "PocketSwift USB 3.2 Silver Metal Pendrive" },
        { url: VERIFIED_IMAGES.pendriveUsbA, altText: "PocketSwift gold-plated USB-A connector close-up" },
      ],
      options: [
        { name: "Storage", values: ["32GB", "64GB", "128GB", "256GB"] },
      ],
      variants: [
        { opt1: "32GB", sku: "VC-PSWF-32", price: 49900, compareAtPrice: 69900, stock: 120 },
        { opt1: "64GB", sku: "VC-PSWF-64", price: 69900, compareAtPrice: 89900, stock: 105 },
        { opt1: "128GB", sku: "VC-PSWF-128", price: 114900, compareAtPrice: 144900, stock: 88 },
        { opt1: "256GB", sku: "VC-PSWF-256", price: 189900, compareAtPrice: 239900, stock: 62 },
      ],
    },
    {
      title: "ArmorSSD Pocket NVMe External Portable SSD",
      slug: "armorssd-pocket-nvme-portable-ssd",
      description:
        "1050MB/s read/write rugged portable NVMe solid-state drive built with IP65 dust/splash protection, hardware AES-256 encryption, and 2-meter drop shielding. Includes both USB-C to USB-C and USB-A braided cables.",
      dept: "ssds",
      collectionKeys: ["storage", "featured"],
      tags: ["ssd", "external storage", "nvme", "usb-c", "backup"],
      media: [
        { url: VERIFIED_IMAGES.ssdPocket, altText: "ArmorSSD Pocket NVMe Portable SSD" },
        { url: VERIFIED_IMAGES.ssdBlueLaptop, altText: "ArmorSSD connected to ultrabook workstation" },
        { url: VERIFIED_IMAGES.ssdMultiDesk, altText: "External SSD lineup on studio desk" },
      ],
      options: [
        { name: "Storage", values: ["500GB", "1TB", "2TB", "4TB"] },
        { name: "Color", values: ["Graphite Black", "Deep Indigo"] },
      ],
      variants: [
        { opt1: "500GB", opt2: "Graphite Black", sku: "VC-ASSD-500-BLK", price: 549900, compareAtPrice: 649900, stock: 45 },
        { opt1: "500GB", opt2: "Deep Indigo", sku: "VC-ASSD-500-IND", price: 549900, compareAtPrice: 649900, stock: 36 },
        { opt1: "1TB", opt2: "Graphite Black", sku: "VC-ASSD-1TB-BLK", price: 899900, compareAtPrice: 1049900, stock: 50 },
        { opt1: "1TB", opt2: "Deep Indigo", sku: "VC-ASSD-1TB-IND", price: 899900, compareAtPrice: 1049900, stock: 38 },
        { opt1: "2TB", opt2: "Graphite Black", sku: "VC-ASSD-2TB-BLK", price: 1599900, compareAtPrice: 1849900, stock: 28 },
        { opt1: "2TB", opt2: "Deep Indigo", sku: "VC-ASSD-2TB-IND", price: 1599900, compareAtPrice: 1849900, stock: 22 },
        { opt1: "4TB", opt2: "Graphite Black", sku: "VC-ASSD-4TB-BLK", price: 2799900, compareAtPrice: 3199900, stock: 12 },
        { opt1: "4TB", opt2: "Deep Indigo", sku: "VC-ASSD-4TB-IND", price: 2799900, compareAtPrice: 3199900, stock: 9 },
      ],
    },

    // --- MICE & DESK GEAR / CHARGERS / POWER BANKS (3 products) ---
    {
      title: "PrecisionGlide 8K Ergonomic Wireless Mouse",
      slug: "precisionglide-8k-wireless-mouse",
      description:
        "Sub-58g ultralight wireless optical mouse built around a 30,000 DPI flagship sensor, crisp optical microswitches rated for 90M clicks, zero-drag PTFE feet, and MagDock USB-C fast charging.",
      dept: "mice",
      collectionKeys: ["desk-gear", "keyboards"],
      tags: ["mouse", "wireless mouse", "ergonomic", "gaming", "8k"],
      media: [
        { url: VERIFIED_IMAGES.mousePro, altText: "PrecisionGlide 8K Wireless Mouse studio shot" },
        { url: VERIFIED_IMAGES.mouseSetup, altText: "PrecisionGlide Wireless Mouse desktop gaming setup" },
      ],
      options: [
        { name: "Color", values: ["Arctic Mist White", "Obsidian Stealth"] },
        { name: "Polling Tier", values: ["Standard 4K Wireless", "8K HyperPolling Receiver"] },
      ],
      variants: [
        { opt1: "Arctic Mist White", opt2: "Standard 4K Wireless", sku: "VC-GLID-WHT-4K", price: 399900, compareAtPrice: 499900, stock: 54 },
        { opt1: "Arctic Mist White", opt2: "8K HyperPolling Receiver", sku: "VC-GLID-WHT-8K", price: 529900, compareAtPrice: 629900, stock: 31 },
        { opt1: "Obsidian Stealth", opt2: "Standard 4K Wireless", sku: "VC-GLID-BLK-4K", price: 399900, compareAtPrice: 499900, stock: 61 },
        { opt1: "Obsidian Stealth", opt2: "8K HyperPolling Receiver", sku: "VC-GLID-BLK-8K", price: 529900, compareAtPrice: 629900, stock: 35 },
      ],
    },
    {
      title: "VoltCore 100W Laptop USB-C Fast Power Bank",
      slug: "voltcore-100w-usbc-power-bank",
      description:
        "Flight-safe anodized aluminum power bank delivering up to 100W bidirectional USB-C Power Delivery to charge laptops, drones, tablets, and phones simultaneously with digital OLED wattage telemetry.",
      dept: "power",
      collectionKeys: ["desk-gear", "featured"],
      tags: ["power bank", "usb-c pd", "100w", "charger", "portable"],
      media: [
        { url: VERIFIED_IMAGES.powerBankMetal, altText: "VoltCore Anodized Metal Laptop Power Bank" },
        { url: VERIFIED_IMAGES.powerBankDesk, altText: "VoltCore charging phone via dual USB-C ports" },
      ],
      options: [
        { name: "Capacity", values: ["10000mAh (45W PD)", "20000mAh (100W PD)", "27000mAh (140W Pro)"] },
      ],
      variants: [
        { opt1: "10000mAh (45W PD)", sku: "VC-VCOR-10K", price: 249900, compareAtPrice: 299900, stock: 75 },
        { opt1: "20000mAh (100W PD)", sku: "VC-VCOR-20K", price: 449900, compareAtPrice: 549900, stock: 52 },
        { opt1: "27000mAh (140W Pro)", sku: "VC-VCOR-27K", price: 649900, compareAtPrice: 799900, stock: 28 },
      ],
    },
    {
      title: "SwiftGaN 65W / 100W Multi-Port GaN Fast Charger",
      slug: "swiftgan-multi-port-fast-charger",
      description:
        "Ultra-compact Gallium Nitride (GaN II) wall adapter engineered with active thermal monitoring, PPS fast-charge negotiation, foldable BIS pins, and optional 100W braided multi-tip e-marker cable bundle.",
      dept: "power",
      collectionKeys: ["desk-gear"],
      tags: ["gan charger", "usb-c", "fast charger", "adapter", "cable"],
      media: [
        { url: VERIFIED_IMAGES.chargerDualPort, altText: "SwiftGaN Compact Dual USB-C Wall Charger" },
        { url: VERIFIED_IMAGES.chargerMultiKit, altText: "SwiftGaN multi-connector fast charging kit" },
      ],
      options: [
        { name: "Wattage", values: ["35W Dual Mini", "65W Tri-Port GaN", "100W Quad-Port Desktop"] },
        { name: "Bundle", values: ["Adapter Only", "Adapter + 100W Braided Cable Kit"] },
      ],
      variants: [
        { opt1: "35W Dual Mini", opt2: "Adapter Only", sku: "VC-SGAN-35-STD", price: 149900, compareAtPrice: 189900, stock: 88 },
        { opt1: "35W Dual Mini", opt2: "Adapter + 100W Braided Cable Kit", sku: "VC-SGAN-35-KIT", price: 199900, compareAtPrice: 249900, stock: 64 },
        { opt1: "65W Tri-Port GaN", opt2: "Adapter Only", sku: "VC-SGAN-65-STD", price: 249900, compareAtPrice: 299900, stock: 74 },
        { opt1: "65W Tri-Port GaN", opt2: "Adapter + 100W Braided Cable Kit", sku: "VC-SGAN-65-KIT", price: 299900, compareAtPrice: 359900, stock: 58 },
        { opt1: "100W Quad-Port Desktop", opt2: "Adapter Only", sku: "VC-SGAN-100-STD", price: 379900, compareAtPrice: 449900, stock: 42 },
        { opt1: "100W Quad-Port Desktop", opt2: "Adapter + 100W Braided Cable Kit", sku: "VC-SGAN-100-KIT", price: 429900, compareAtPrice: 499900, stock: 33 },
      ],
    },
  ].map((p) => ({
    ...p,
    typeId: types[p.dept].id,
    categoryId: categories[p.dept].id,
    collectionIds: col(p.collectionKeys),
  }));
}

async function resolveOwnerUsers(db) {
  const res = await db.query(
    `SELECT id, email FROM users WHERE email IN ($1, $2)`,
    ["aashifanshaf786@gmail.com", "merchant@example.com"],
  );
  const byEmail = Object.fromEntries(res.rows.map((r) => [r.email, r.id]));
  const primaryUserId = byEmail["aashifanshaf786@gmail.com"] || res.rows[0]?.id;
  if (!primaryUserId) {
    throw new Error("No owner user found in users table to own VoltCraft Electronics store.");
  }
  const secondaryUserId = byEmail["merchant@example.com"] ?? null;
  return { primaryUserId, secondaryUserId };
}

async function ensureOrganizationAndSubscription(db, primaryUserId, secondaryUserId) {
  const existingOrg = await db.query(
    `SELECT id, name FROM organizations WHERE name = $1 LIMIT 1`,
    [ORG_NAME],
  );

  let orgId = existingOrg.rows[0]?.id;
  if (!orgId) {
    orgId = generateUuidV7();
    await db.query(
      `INSERT INTO organizations (id, name, status) VALUES ($1, $2, 'ACTIVE')`,
      [orgId, ORG_NAME],
    );
  }

  for (const uid of [primaryUserId, secondaryUserId].filter(Boolean)) {
    await db.query(
      `INSERT INTO organization_memberships (id, organization_id, user_id, role, status)
       VALUES ($1, $2, $3, 'owner', 'ACTIVE')
       ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner', status = 'ACTIVE'`,
      [generateUuidV7(), orgId, uid],
    );
  }

  // Ensure an ACTIVE organization-level Growth Plan subscription (up to 5 stores, 2500 products/store)
  const existingSub = await db.query(
    `SELECT id FROM platform_subscriptions
     WHERE organization_id = $1 AND scope = 'ORGANIZATION' AND status IN ('ACTIVE', 'TRIAL')
     LIMIT 1`,
    [orgId],
  );
  if (existingSub.rows.length === 0) {
    await db.query(
      `INSERT INTO platform_subscriptions (
         id, organization_id, plan_id, scope, status, billing_interval, source, is_demo,
         current_period_start, current_period_end, grace_period_ends_at
       ) VALUES (
         $1, $2, $3, 'ORGANIZATION', 'ACTIVE', 'MONTHLY', 'SEED', TRUE,
         NOW(), NOW() + INTERVAL '365 days', NOW() + INTERVAL '372 days'
       )`,
      [generateUuidV7(), orgId, GROWTH_PLAN_ID],
    );
  } else {
    await db.query(
      `UPDATE platform_subscriptions
       SET plan_id = $2, status = 'ACTIVE', current_period_end = GREATEST(current_period_end, NOW() + INTERVAL '365 days')
       WHERE id = $1`,
      [existingSub.rows[0].id, GROWTH_PLAN_ID],
    );
  }

  return orgId;
}

async function ensureElectronicsStore(db, storeService, orgId, primaryUserId, secondaryUserId) {
  const existing = await db.query(
    `SELECT id, name, slug, status FROM stores WHERE slug = $1 LIMIT 1`,
    [STORE_SLUG],
  );

  let storeId = existing.rows[0]?.id;
  if (!storeId) {
    const created = await storeService.createStore(db, primaryUserId, {
      organizationId: orgId,
      name: STORE_NAME,
      slug: STORE_SLUG,
      currency: "INR",
      locale: "en-IN",
      timezone: "Asia/Kolkata",
      status: "ACTIVE",
      contactEmail: "support@voltcraft.tech",
      supportEmail: "care@voltcraft.tech",
      contactPhone: "+91 80 4120 8890",
      description:
        "Precision consumer electronics, ANC audio gear, 4K IPS & OLED displays, custom mechanical keyboards, and high-speed NVMe & USB-C storage hardware.",
    });
    storeId = created.id;
  }

  // Classify store explicitly as Electronics (`is_fashion = false`, `fit_check_enabled = false`)
  await db.query(
    `UPDATE stores
     SET store_type_id = $2, fit_check_enabled = FALSE, status = 'ACTIVE', updated_at = NOW()
     WHERE id = $1`,
    [storeId, ELECTRONICS_STORE_TYPE_ID],
  );

  if (secondaryUserId) {
    await db.query(
      `INSERT INTO store_memberships (id, store_id, user_id, role, status)
       VALUES ($1, $2, $3, 'owner', 'ACTIVE')
       ON CONFLICT (store_id, user_id) DO UPDATE SET role = 'owner', status = 'ACTIVE'`,
      [generateUuidV7(), storeId, secondaryUserId],
    );
  }

  const deployed = await storeService.deployStore(db, storeId, primaryUserId);
  if (!deployed.entitlement.isEntitled || !deployed.entitlement.canDeploy) {
    throw new Error(`Store entitlement blocked deployment: ${deployed.entitlement.reasonCode}`);
  }

  return storeId;
}

async function ensureStoreOperations(db, shippingService, storeId) {
  // Multi-currency exchange rates relative to INR base currency
  await db.query(
    `INSERT INTO store_currencies (store_id, currency, exchange_rate, rounding_rule, is_enabled)
     VALUES
       ($1, 'INR', 1.000000, 'NONE', true),
       ($1, 'USD', 0.011905, 'NONE', true),
       ($1, 'EUR', 0.010990, 'NONE', true),
       ($1, 'GBP', 0.009430, 'NONE', true),
       ($1, 'AED', 0.043670, 'NONE', true)
     ON CONFLICT (store_id, currency) DO UPDATE
     SET exchange_rate = EXCLUDED.exchange_rate, is_enabled = true, updated_at = NOW()`,
    [storeId],
  );

  // Active discounts
  const discounts = [
    {
      code: "TECH15",
      name: "VoltCraft Launch 15% Off",
      description: "15% off hardware orders over ₹1,999",
      type: "PERCENTAGE",
      value: 15,
      currency: null,
      minimumSubtotal: 199900,
    },
    {
      code: "WELCOME10",
      name: "Welcome 10% Off",
      description: "10% off your first order",
      type: "PERCENTAGE",
      value: 10,
      currency: null,
      minimumSubtotal: 0,
    },
    {
      code: "VOLT500",
      name: "Flat ₹500 Off Electronics",
      description: "₹500 off orders above ₹4,999",
      type: "FIXED_AMOUNT",
      value: 50000,
      currency: "INR",
      minimumSubtotal: 499900,
    },
  ];

  for (const d of discounts) {
    await db.query(
      `INSERT INTO discounts (id, store_id, code, name, description, type, value, currency, minimum_subtotal, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'ACTIVE')
       ON CONFLICT (store_id, code) DO UPDATE
       SET name = EXCLUDED.name, description = EXCLUDED.description, value = EXCLUDED.value,
           minimum_subtotal = EXCLUDED.minimum_subtotal, status = 'ACTIVE', updated_at = NOW()`,
      [generateUuidV7(), storeId, d.code, d.name, d.description, d.type, d.value, d.currency, d.minimumSubtotal],
    );
  }

  // Shipping zones & rates
  const existingZones = await shippingService.listZones(db, storeId);
  if (existingZones.length === 0) {
    const zone = await shippingService.createZone(db, storeId, {
      name: "Pan-India & Global Priority Fulfillment",
      countryCodes: ["IN", "US", "GB", "AE", "SG", "CA", "DE", "AU"],
      priority: 10,
      isActive: true,
    });
    await shippingService.createRate(db, storeId, zone.id, {
      name: "Standard Tracked Insured Delivery (Free over ₹2,999)",
      price: 9900,
      freeOverSubtotal: 299900,
      estimatedDaysMin: 2,
      estimatedDaysMax: 5,
      isActive: true,
    });
    await shippingService.createRate(db, storeId, zone.id, {
      name: "Express Air Priority Courier",
      price: 24900,
      estimatedDaysMin: 1,
      estimatedDaysMax: 2,
      isActive: true,
    });
  }
}

async function ensureTypesAndCategories(db, productService, storeId) {
  const existingTypes = await productService.listProductTypes(db, storeId);
  const typesBySlug = Object.fromEntries(existingTypes.map((t) => [t.slug, t]));

  const existingCats = await productService.listCategories(db, storeId);
  const catsBySlug = Object.fromEntries(existingCats.map((c) => [c.slug, c]));

  const typeMap = {};
  const categoryMap = {};

  for (const dept of DEPARTMENTS) {
    typeMap[dept.key] =
      typesBySlug[dept.slug] ??
      (await productService.createProductType(db, storeId, {
        name: dept.name,
        slug: dept.slug,
      }));

    categoryMap[dept.key] =
      catsBySlug[dept.slug] ??
      (await productService.createCategory(db, storeId, {
        name: dept.name,
        slug: dept.slug,
        position: dept.position,
        description: `${dept.name} products and engineered hardware`,
      }));
  }

  return { typeMap, categoryMap };
}

async function ensureCollections(db, collectionService, storeId) {
  const existing = await collectionService.listCollections(db, storeId, { limit: 100 });
  const bySlug = Object.fromEntries(existing.items.map((c) => [c.slug, c]));
  const map = {};

  for (const col of COLLECTIONS_DATA) {
    if (bySlug[col.slug]) {
      map[col.key] = bySlug[col.slug];
      await collectionService.updateCollection(db, storeId, bySlug[col.slug].id, {
        title: col.title,
        description: col.description,
        imageUrl: col.imageUrl,
        status: "ACTIVE",
      });
    } else {
      map[col.key] = await collectionService.createCollection(db, storeId, {
        title: col.title,
        slug: col.slug,
        description: col.description,
        imageUrl: col.imageUrl,
        status: "ACTIVE",
      });
    }
  }
  return map;
}

async function ensureCatalogProducts(db, productService, storeId, typeMap, categoryMap, collectionMap) {
  const specs = buildProductsCatalog(typeMap, categoryMap, collectionMap);
  const existingRes = await db.query(
    `SELECT id, slug FROM products WHERE store_id = $1`,
    [storeId],
  );
  const existingBySlug = Object.fromEntries(existingRes.rows.map((r) => [r.slug, r.id]));

  const createdIds = [];
  const skippedSlugs = [];

  for (const item of specs) {
    if (existingBySlug[item.slug]) {
      skippedSlugs.push(item.slug);
      continue;
    }

    for (const v of item.variants) {
      if (item.options[0] && v.opt1 && !item.options[0].values.includes(v.opt1)) {
        throw new Error(`Invalid option1 '${v.opt1}' on product '${item.slug}'`);
      }
      if (item.options[1] && v.opt2 && !item.options[1].values.includes(v.opt2)) {
        throw new Error(`Invalid option2 '${v.opt2}' on product '${item.slug}'`);
      }
    }

    // Build non-publishable options explicitly so NO standalone variant products are published
    const options = item.options.map((opt, idx) => ({
      name: opt.name,
      position: idx,
      values: opt.values,
      isPublishable: false,
      optionValues: opt.values.map((val, valIdx) => ({
        value: val,
        displayTitle: null,
        isPublished: false,
        position: valIdx,
      })),
    }));

    const variants = item.variants.map((v, vIdx) => {
      const optParts = [v.opt1, v.opt2, v.opt3].filter(Boolean);
      return {
        title: optParts.join(" / "),
        displayTitle: null,
        publishedAsProduct: false,
        sku: v.sku,
        price: v.price,
        compareAtPrice: v.compareAtPrice ?? null,
        position: vIdx,
        status: "ACTIVE",
        option1: v.opt1 ?? null,
        option2: v.opt2 ?? null,
        option3: v.opt3 ?? null,
        inventoryQuantity: v.stock,
      };
    });

    const created = await productService.createProduct(db, storeId, {
      title: item.title,
      description: item.description,
      slug: item.slug,
      status: "ACTIVE",
      typeId: item.typeId,
      categoryId: item.categoryId,
      tags: item.tags,
      lowStockThreshold: 5,
      codEnabled: true,
      media: item.media.map((m, idx) => ({
        url: m.url,
        altText: m.altText,
        position: idx,
      })),
      options,
      variants,
      collectionIds: item.collectionIds,
    });
    createdIds.push({ id: created.id, slug: created.slug, variants: created.variants.length });
  }

  return { totalDefined: specs.length, createdIds, skippedSlugs };
}

async function ensureLandingPage(db, storeService, storeId, primaryUserId) {
  const highTechDarkColors = getPaletteColors("high-tech", "dark");
  const config = {
    version: 2,
    theme: {
      designTheme: "neo-modern",
      appearanceToggle: true,
      mode: "dark",
      presetId: "high-tech",
      colors: highTechDarkColors,
      typography: {
        headingFont: "space-grotesk",
        bodyFont: "inter",
        scale: "md",
        headingWeight: "bold",
        bodyWeight: "normal",
      },
      animations: {
        enabled: true,
        intensity: "medium",
      },
      buttons: {
        shape: "pill",
        variant: "solid",
        hoverEffect: "glow",
        shapeSource: "theme",
        variantSource: "theme",
        hoverEffectSource: "theme",
      },
    },
    sections: [
      {
        id: "hero_electronics",
        type: "hero",
        title: "Hero Banner",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "medium" },
        styles: { paddingTop: "xl", paddingBottom: "xl", alignment: "left" },
        layout: {
          mode: "auto",
          containerWidth: "standard",
          horizontalAlignment: "left",
          gap: "md",
        },
        elements: [],
        config: {
          headline: "Hardware engineered for clarity and speed.",
          subheading:
            "ANC studio audio, color-calibrated 4K monitors, hot-swap mechanical keyboards, and high-speed NVMe storage shipped insured across every order.",
          eyebrow: "SERIES 01 HARDWARE",
          ctaText: "Explore catalog",
          ctaLink: "/products",
          cta2Text: "Browse collections",
          cta2Link: "/collections",
          layout: "split",
          backgroundStyle: "gradient",
          badge: "2-YR WARRANTY",
        },
      },
      {
        id: "trust_electronics",
        type: "testimonials",
        title: "Engineering Guarantees",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "subtle" },
        styles: { paddingTop: "md", paddingBottom: "md" },
        layout: {
          mode: "stack",
          containerWidth: "standard",
          horizontalAlignment: "center",
          gap: "lg",
        },
        elements: [],
        config: {
          heading: "Built for everyday creators and engineers",
          subtitle: "Every VoltCraft device is serial-verified and stress-tested before dispatch.",
          badges: [
            {
              icon: "shield",
              title: "2-Year Hardware Warranty",
              description: "Express advance replacement across audio, displays, and peripherals.",
            },
            {
              icon: "check",
              title: "Factory Calibrated",
              description: "Delta-E calibrated monitors and bench-tested acoustic transducers.",
            },
            {
              icon: "truck",
              title: "Free Shipping Over ₹2,999",
              description: "Static-safe shockproof packaging with tracked courier delivery.",
            },
            {
              icon: "sparkles",
              title: "Razorpay & COD Ready",
              description: "UPI, cards, wallets, and multi-currency storefront checkout.",
            },
          ],
          items: [
            {
              quote:
                "Switched our entire edit bay to the LumenView 4K displays and ArmorSSD drives—rock-solid speeds and clean single-cable desk setups.",
              author: "Rohan Nair",
              role: "Post-Production Lead, Verified Buyer",
              rating: 5,
            },
          ],
        },
      },
      {
        id: "collections_electronics",
        type: "collection_showcase",
        title: "Shop by Department",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "medium" },
        styles: { paddingTop: "lg", paddingBottom: "lg" },
        layout: {
          mode: "stack",
          containerWidth: "standard",
          gap: "md",
        },
        elements: [],
        config: {
          heading: "Shop by Department",
          subtitle: "Headphones, Bluetooth speakers, displays, mechanical keyboards, and portable storage",
          columns: 3,
          viewAllLink: "/collections",
        },
      },
      {
        id: "featured_electronics",
        type: "featured_products",
        title: "Featured Hardware Grid",
        isVisible: true,
        animation: { preset: "stagger", intensity: "medium" },
        styles: { paddingTop: "lg", paddingBottom: "lg" },
        layout: {
          mode: "stack",
          containerWidth: "standard",
          gap: "md",
        },
        elements: [],
        config: {
          heading: "Flagship Releases",
          subtitle: "Select capacities, switches, or screen sizes directly inside each single listing.",
          source: "all",
          columns: 4,
          limit: 8,
          showPrice: true,
          showBadge: true,
          viewAllLink: "/products",
        },
      },
      {
        id: "promo_electronics",
        type: "promotional_banner",
        title: "Launch Offer Banner",
        isVisible: true,
        animation: { preset: "fade-in", intensity: "subtle" },
        styles: { paddingTop: "sm", paddingBottom: "sm" },
        layout: {
          mode: "row",
          containerWidth: "standard",
          horizontalAlignment: "space-between",
          verticalAlignment: "center",
          gap: "md",
        },
        elements: [],
        config: {
          bannerText: "15% Off orders above ₹1,999 + free insured express delivery over ₹2,999",
          highlightCode: "TECH15",
          badgeText: "LAUNCH DROP",
          link: "/products",
          style: "accent",
        },
      },
      {
        id: "carousel_electronics",
        type: "product_carousel",
        title: "Essential Gear Carousel",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "medium" },
        styles: { paddingTop: "lg", paddingBottom: "lg" },
        layout: {
          mode: "stack",
          containerWidth: "standard",
          gap: "md",
        },
        elements: [],
        config: {
          heading: "Storage, Audio & Desk Highlights",
          subtitle: "Swipe through high-speed USB-C pendrives, speakers, keyboards, and displays",
          sourceType: "products",
          limit: 8,
          layout: "cards",
          showArrows: true,
          showPagination: true,
          viewAllLink: "/products",
        },
      },
      {
        id: "editorial_electronics",
        type: "editorial",
        title: "Workspace Engineering",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "medium" },
        styles: { paddingTop: "xl", paddingBottom: "xl" },
        layout: {
          mode: "columns-2",
          containerWidth: "standard",
          columnsRatio: "50_50",
          verticalAlignment: "center",
          gap: "xl",
        },
        elements: [],
        config: {
          eyebrow: "Design Philosophy",
          heading: "Machined Aluminum Meets Reference Acoustics",
          description:
            "Instead of disposable plastic accessories, every VoltCraft release prioritizes replaceable components, GaN thermal efficiency, metal OTG housings, and open firmware configurability.",
          secondaryText:
            "Choose your exact storage capacity, switch profile, or panel size right inside the product page.",
          imageUrl: VERIFIED_IMAGES.monitorCurved,
          imagePosition: "right",
          ctaText: "Explore all products",
          ctaLink: "/products",
        },
      },
      {
        id: "newsletter_electronics",
        type: "newsletter",
        title: "Firmware & Drop Alerts",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "subtle" },
        styles: { paddingTop: "lg", paddingBottom: "lg" },
        layout: {
          mode: "stack",
          containerWidth: "narrow",
          horizontalAlignment: "center",
          gap: "md",
        },
        elements: [],
        config: {
          heading: "Early access to hardware drops",
          description:
            "Receive batch restock notifications, firmware releases, and member-only bundle discounts.",
          placeholder: "Enter your work or personal email...",
          buttonText: "Join list",
          disclaimer: "Zero spam. Unsubscribe anytime.",
        },
      },
    ],
  };

  await storeService.saveLandingPageDraft(db, storeId, primaryUserId, config);
  await storeService.publishLandingPage(db, storeId, primaryUserId, config);
}

async function main() {
  loadRootEnv();
  const db = createDatabase(getDatabaseConfig());
  const storeService = new StoreService();
  const productService = new ProductService();
  const collectionService = new CollectionService();
  const shippingService = new ShippingService();

  try {
    const { primaryUserId, secondaryUserId } = await resolveOwnerUsers(db);
    const orgId = await ensureOrganizationAndSubscription(db, primaryUserId, secondaryUserId);
    const storeId = await ensureElectronicsStore(db, storeService, orgId, primaryUserId, secondaryUserId);
    await ensureStoreOperations(db, shippingService, storeId);
    const { typeMap, categoryMap } = await ensureTypesAndCategories(db, productService, storeId);
    const collectionMap = await ensureCollections(db, collectionService, storeId);
    const productSummary = await ensureCatalogProducts(
      db,
      productService,
      storeId,
      typeMap,
      categoryMap,
      collectionMap,
    );
    await ensureLandingPage(db, storeService, storeId, primaryUserId);

    console.log(
      JSON.stringify(
        {
          ok: true,
          orgId,
          storeId,
          storeName: STORE_NAME,
          storeSlug: STORE_SLUG,
          productTypesCount: Object.keys(typeMap).length,
          categoriesCount: Object.keys(categoryMap).length,
          collectionsCount: Object.keys(collectionMap).length,
          products: productSummary,
        },
        null,
        2,
      ),
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error("Failed to seed electronics store:", err);
  process.exit(1);
});
