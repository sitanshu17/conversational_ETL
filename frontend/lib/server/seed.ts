import 'server-only';
import type { DatasetRow } from '@/types/dataset';

/** Deterministic PRNG so seeded datasets are stable across restarts. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

const pick = <T,>(rng: Rng, items: readonly T[]) => items[Math.floor(rng() * items.length)];
const chance = (rng: Rng, p: number) => rng() < p;
const pad = (value: number, size: number) => String(value).padStart(size, '0');
const round2 = (value: number) => Math.round(value * 100) / 100;

const FIRST_NAMES = [
  'Ava', 'Liam', 'Noah', 'Emma', 'Olivia', 'Mateo', 'Sofia', 'Lucas', 'Mia', 'Amara', 'Kenji', 'Priya',
  'Diego', 'Chloe', 'Ethan', 'Zara', 'Omar', 'Hannah', 'Leo', 'Isla', 'Arjun', 'Nora', 'Felix', 'Yuki',
];
const LAST_NAMES = [
  'Johnson', 'Garcia', 'Chen', 'Patel', 'Müller', 'Silva', 'Kim', 'Nguyen', 'Okafor', 'Rossi', 'Dubois',
  'Andersen', 'Tanaka', 'Hughes', 'Novak', 'Reyes', 'Kowalski', 'Haddad', 'Singh', 'Brown',
];
const COUNTRY_VARIANTS: Record<string, readonly string[]> = {
  US: ['US', 'USA', 'United States', 'U.S.', 'us'],
  GB: ['GB', 'UK', 'United Kingdom', 'gb'],
  DE: ['DE', 'Germany', 'de'],
  FR: ['FR', 'France'],
  IN: ['IN', 'India'],
  BR: ['BR', 'Brazil'],
  JP: ['JP', 'Japan'],
  CA: ['CA', 'Canada'],
  AU: ['AU', 'Australia'],
  NG: ['NG', 'Nigeria'],
};
const CITIES: Record<string, readonly string[]> = {
  US: ['New York', 'Austin', 'Seattle', 'Chicago'],
  GB: ['London', 'Manchester', 'Leeds'],
  DE: ['Berlin', 'Munich', 'Hamburg'],
  FR: ['Paris', 'Lyon'],
  IN: ['Bengaluru', 'Mumbai', 'Pune'],
  BR: ['São Paulo', 'Rio de Janeiro'],
  JP: ['Tokyo', 'Osaka'],
  CA: ['Toronto', 'Vancouver'],
  AU: ['Sydney', 'Melbourne'],
  NG: ['Lagos', 'Abuja'],
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function randomDate(rng: Rng, start: Date, end: Date) {
  return new Date(start.getTime() + rng() * (end.getTime() - start.getTime()));
}

function isoDate(date: Date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** Mostly ISO dates, with a realistic share of US-style and long-form variants. */
function messyDate(rng: Rng, date: Date) {
  const roll = rng();
  if (roll < 0.78) return isoDate(date);
  if (roll < 0.92) return `${pad(date.getUTCMonth() + 1, 2)}/${pad(date.getUTCDate(), 2)}/${date.getUTCFullYear()}`;
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** Log-normal-ish positive values with a long tail. */
function skewed(rng: Rng, median: number, spread = 0.9) {
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  const normal = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return median * Math.exp(normal * spread);
}

export function generateCustomers(count = 2400): DatasetRow[] {
  const rng = mulberry32(20260915);
  const rows: DatasetRow[] = [];
  const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'] as const;

  for (let i = 1; i <= count; i += 1) {
    const iso = pick(rng, Object.keys(COUNTRY_VARIANTS));
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const handle = `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '');
    const orders = Math.max(1, Math.round(skewed(rng, 6, 0.7)));
    let lifetimeValue: number | null = round2(orders * skewed(rng, 68, 0.5));
    if (chance(rng, 0.008)) lifetimeValue = round2(lifetimeValue * (60 + rng() * 80));
    if (chance(rng, 0.015)) lifetimeValue = null;

    let email: string | null = `${handle}${i % 97}@${pick(rng, ['gmail.com', 'outlook.com', 'acme.io', 'proton.me'])}`;
    if (chance(rng, 0.012)) email = `${handle}@`;
    if (chance(rng, 0.025)) email = null;

    const tier = pick(rng, tiers);
    const active = rng() > 0.22;

    rows.push({
      customer_id: `CUST-${pad(i, 5)}`,
      first_name: first,
      last_name: last,
      email,
      phone: chance(rng, 0.062) ? null : `+${pick(rng, ['1', '44', '49', '33', '91', '55', '81'])} ${pad(Math.floor(rng() * 1e9), 9)}`,
      country: chance(rng, 0.018) ? null : pick(rng, COUNTRY_VARIANTS[iso]),
      city: pick(rng, CITIES[iso]),
      signup_date: messyDate(rng, randomDate(rng, new Date('2023-01-01'), new Date('2026-09-20'))),
      orders: chance(rng, 0.006) ? 'n/a' : orders,
      lifetime_value: lifetimeValue,
      is_active: chance(rng, 0.03) ? pick(rng, ['yes', '1', 'no']) : active,
      loyalty_tier: chance(rng, 0.04) ? tier.toLowerCase() : tier,
    });
  }

  // Inject exact duplicates, the way double-exports usually produce them.
  for (let d = 0; d < 38; d += 1) rows.push({ ...rows[Math.floor(rng() * count)] });
  return rows;
}

export function generateSalesOrders(count = 5200): DatasetRow[] {
  const rng = mulberry32(88112026);
  const products = [
    { name: 'Laptop Pro 15', category: 'Electronics', price: 1299 },
    { name: 'Monitor 4K 27"', category: 'Electronics', price: 449 },
    { name: 'Wireless Mouse', category: 'Peripherals', price: 34.99 },
    { name: 'Mechanical Keyboard', category: 'Peripherals', price: 89.99 },
    { name: 'USB-C Hub', category: 'Accessories', price: 49.99 },
    { name: 'Noise-Cancelling Headphones', category: 'Audio', price: 249 },
    { name: 'Webcam HD', category: 'Peripherals', price: 79.99 },
    { name: 'Standing Desk', category: 'Office', price: 599 },
    { name: 'Desk Lamp LED', category: 'Office', price: 39.99 },
    { name: 'External SSD 1TB', category: 'Storage', price: 129 },
  ] as const;
  const regions = ['North America', 'Europe', 'APAC', 'LATAM', 'Middle East'] as const;
  const channels = ['Online', 'Retail', 'Partner'] as const;
  const statuses = ['Completed', 'Completed', 'Completed', 'Completed', 'Shipped', 'Pending', 'Refunded', 'Cancelled'];
  const rows: DatasetRow[] = [];

  for (let i = 1; i <= count; i += 1) {
    const product = pick(rng, products);
    let quantity = Math.max(1, Math.round(skewed(rng, 2, 0.8)));
    if (chance(rng, 0.004)) quantity = -quantity;
    const discount = chance(rng, 0.07) ? null : pick(rng, [0, 0, 0, 0.05, 0.1, 0.15]);
    const unitPrice = round2(product.price * (0.95 + rng() * 0.1));
    let revenue = round2(quantity * unitPrice * (1 - (discount ?? 0)));
    if (chance(rng, 0.003)) revenue = round2(revenue * 40);

    rows.push({
      order_id: `SO-${pad(100000 + i, 6)}`,
      order_date: isoDate(randomDate(rng, new Date('2026-01-01'), new Date('2026-09-25'))),
      customer_id: `CUST-${pad(1 + Math.floor(rng() * 2400), 5)}`,
      product: product.name,
      category: product.category,
      region: chance(rng, 0.01) ? null : pick(rng, regions),
      channel: pick(rng, channels),
      quantity,
      unit_price: unitPrice,
      discount,
      revenue,
      status: pick(rng, statuses),
    });
  }
  return rows;
}

export function generateInventory(count = 860): DatasetRow[] {
  const rng = mulberry32(4402026);
  const warehouses = ['RNO-1', 'AUS-2', 'FRA-1', 'SIN-1', 'DUB-1'] as const;
  const suppliers = ['Northwind Supply', 'Contoso Parts', 'Globex', 'Initech Components', 'Umbrella Logistics'];
  const adjectives = ['Compact', 'Pro', 'Ultra', 'Classic', 'Eco', 'Max', 'Mini'];
  const nouns = ['Bracket', 'Adapter', 'Cable', 'Sensor', 'Charger', 'Switch', 'Mount', 'Battery', 'Panel', 'Fan'];
  const rows: DatasetRow[] = [];

  for (let i = 1; i <= count; i += 1) {
    const onHand = Math.round(skewed(rng, 140, 1.1));
    const reorderPoint = Math.round(20 + rng() * 80);
    rows.push({
      sku: `SKU-${pad(40000 + i, 5)}`,
      product_name: `${pick(rng, adjectives)} ${pick(rng, nouns)} ${pick(rng, ['A', 'B', 'X', 'S'])}${Math.floor(rng() * 90) + 10}`,
      warehouse: pick(rng, warehouses),
      on_hand: onHand,
      reorder_point: reorderPoint,
      unit_cost: chance(rng, 0.03) ? null : round2(skewed(rng, 12, 0.8)),
      supplier: chance(rng, 0.05) ? null : pick(rng, suppliers),
      last_restocked: isoDate(randomDate(rng, new Date('2026-03-01'), new Date('2026-09-25'))),
      status: onHand === 0 ? 'Out of stock' : onHand < reorderPoint ? 'Reorder' : 'In stock',
    });
  }
  return rows;
}
