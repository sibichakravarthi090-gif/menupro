/* ==========================================================================
   data.js  —  Sample data + the "Store" (a small wrapper around localStorage)
   --------------------------------------------------------------------------
   HOW DATA WORKS IN MENUPRO
   - All data lives in ONE JavaScript object called Store.db
   - Store.db is saved to the browser's localStorage as JSON text
   - On the very first visit, buildSeedData() creates realistic sample data
   - After that, the data is loaded from localStorage on every page load

   Tables (arrays) inside Store.db:
     categories : id, name, description, icon, display_order
     items      : id, name, description, category_id, price, dietary_tags,
                  image, status, ingredients, allergens (+ a few extra fields)
     inventory  : id, ingredient_name, quantity, unit, reorder_level, item_id
     pricing    : id, item_id, price, special_price, start_date, end_date, is_active
     versions   : id, version_number, changes, created_date, created_by
     analytics  : id, item_id, views, orders, revenue, date
     users      : id, username, password, role
     tags       : id, name, icon, color   (dietary tags)
   ========================================================================== */

const CURRENCY = '₹';

/* Build an Unsplash photo URL from a photo id (every image also has a
   built-in fallback picture, see Utils.imgFallback in utils.js). */
const IMG = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=70`;

/* Small date helper used only while creating sample data */
function seedDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

/* A tiny seeded random number generator so sample analytics look realistic
   but are always generated the same way. */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSeedData() {
  const pad = (n, w = 3) => String(n).padStart(w, '0');
  const nowIso = new Date().toISOString();

  /* ---------- Categories ---------- */
  const catNames = [
    ['Appetizers', 'Light bites and starters to begin your meal.', '🍤'],
    ['Soups & Salads', 'Warm soups and fresh, crisp salads.', '🥗'],
    ['Main Course', 'Hearty, satisfying signature mains.', '🍛'],
    ['Pizzas', 'Hand-stretched, stone-baked pizzas.', '🍕'],
    ['Burgers', 'Juicy burgers served with crispy fries.', '🍔'],
    ['Desserts', 'Sweet endings made fresh every day.', '🍰'],
    ['Beverages', 'Refreshing drinks, coffees and teas.', '🥤'],
    ['Specials', 'Limited-time chef creations and premium dishes.', '⭐']
  ];
  const categories = catNames.map((c, i) => ({
    id: 'CAT-' + pad(i + 1), name: c[0], description: c[1], icon: c[2], display_order: i + 1
  }));

  /* ---------- Dietary tags ---------- */
  const tagRows = [
    ['Vegetarian', '🥬', '#16A34A'], ['Non-Vegetarian', '🍗', '#B45309'],
    ['Vegan', '🌱', '#15803D'], ['Gluten-Free', '🌾', '#CA8A04'],
    ['Dairy-Free', '🥛', '#2563EB'], ['Spicy', '🌶️', '#DC2626'],
    ["Chef's Special", '👨‍🍳', '#E11D48']
  ];
  const tags = tagRows.map((t, i) => ({ id: 'TAG-' + pad(i + 1), name: t[0], icon: t[1], color: t[2] }));
  const T = { V: 'TAG-001', N: 'TAG-002', VG: 'TAG-003', GF: 'TAG-004', DF: 'TAG-005', SP: 'TAG-006', CH: 'TAG-007' };

  /* ---------- Menu items ----------
     [name, category number, price, tags, status, image id, description,
      ingredients, allergens, daily special?] */
  const rows = [
    ['Crispy Corn Salt & Pepper', 1, 179, ['V', 'DF', 'SP'], 'available', '1573080496219-bb080dd4f877', 'Golden-fried sweet corn tossed with crushed pepper, spring onions and a hint of garlic.', ['Sweet corn', 'Corn flour', 'Black pepper', 'Spring onion', 'Garlic'], []],
    ['Paneer Tikka', 1, 249, ['V', 'GF', 'SP', 'CH'], 'available', '1567188040759-fb8a883dc6d8', 'Cottage cheese cubes marinated in spiced yogurt and charred in the tandoor.', ['Paneer', 'Yogurt', 'Bell pepper', 'Onion', 'Tandoori spices'], ['Dairy']],
    ['Peri-Peri Chicken Wings', 1, 299, ['N', 'SP', 'GF'], 'available', '1608039829572-78524f79c4c7', 'Fiery grilled wings glazed in house peri-peri sauce with a squeeze of lemon.', ['Chicken wings', 'Peri-peri sauce', 'Garlic', 'Lemon'], []],
    ['Cheesy Garlic Bread', 1, 149, ['V'], 'available', '1573140247632-f8fd74997d5c', 'Toasted baguette slices brushed with garlic butter and topped with melted mozzarella.', ['Baguette', 'Butter', 'Garlic', 'Mozzarella'], ['Gluten', 'Dairy']],
    ['Crispy Calamari', 1, 329, ['N', 'DF'], 'limited', '1604909052743-94e838986d24', 'Lightly battered squid rings fried golden and served with lemon aioli.', ['Squid', 'Flour', 'Paprika', 'Lemon', 'Aioli'], ['Gluten', 'Shellfish', 'Egg']],

    ['Tomato Basil Soup', 2, 139, ['V', 'GF'], 'available', '1547592166-23ac45744acd', 'Slow-simmered tomatoes with fresh basil and a swirl of cream.', ['Tomato', 'Basil', 'Cream', 'Garlic'], ['Dairy']],
    ['Hot & Sour Chicken Soup', 2, 169, ['N', 'SP', 'DF'], 'available', '1534422298391-e4f8c172dddb', 'A bold, tangy soup with shredded chicken, mushrooms and a peppery kick.', ['Chicken', 'Mushroom', 'Vinegar', 'Soy sauce', 'Egg'], ['Soy', 'Egg']],
    ['Classic Caesar Salad', 2, 229, ['N'], 'available', '1546069901-ba9599a7e63c', 'Crisp romaine, grilled chicken, parmesan and garlic croutons in creamy Caesar dressing.', ['Romaine lettuce', 'Chicken', 'Parmesan', 'Croutons', 'Caesar dressing'], ['Gluten', 'Dairy', 'Egg', 'Fish']],
    ['Greek Garden Salad', 2, 219, ['V', 'GF'], 'available', '1540189549336-e6e99c3679fe', 'Cucumber, tomato, olives and feta tossed in olive oil and oregano.', ['Cucumber', 'Tomato', 'Olives', 'Feta', 'Red onion', 'Olive oil'], ['Dairy']],
    ['Quinoa Avocado Bowl', 2, 289, ['VG', 'GF', 'DF'], 'new', '1512621776951-a57141f2eefd', 'Protein-rich quinoa with avocado, chickpeas and cherry tomatoes in lemon dressing.', ['Quinoa', 'Avocado', 'Chickpeas', 'Cherry tomato', 'Lemon dressing'], []],

    ['Butter Chicken', 3, 379, ['N', 'GF', 'CH'], 'available', '1603894584373-5ac82b2ae398', 'Tender tandoori chicken simmered in a silky tomato-butter gravy with fenugreek.', ['Chicken', 'Tomato', 'Butter', 'Cream', 'Fenugreek'], ['Dairy']],
    ['Dal Makhani', 3, 289, ['V', 'GF'], 'available', '1546833999-b9f581a1996d', 'Black lentils and kidney beans slow-cooked overnight with butter and cream.', ['Black lentils', 'Kidney beans', 'Butter', 'Cream', 'Tomato'], ['Dairy']],
    ['Grilled Salmon with Lemon Butter', 3, 549, ['N', 'GF'], 'limited', '1467003909585-2f8a72700288', 'Pan-seared salmon fillet with lemon butter sauce and grilled asparagus.', ['Salmon fillet', 'Butter', 'Lemon', 'Asparagus', 'Herbs'], ['Fish', 'Dairy']],
    ['Hyderabadi Chicken Biryani', 3, 349, ['N', 'SP', 'GF'], 'available', '1563379091339-03b21ab4a4f8', 'Aromatic basmati layered with marinated chicken, saffron and fried onions, dum-cooked.', ['Basmati rice', 'Chicken', 'Saffron', 'Fried onion', 'Mint', 'Biryani spices'], ['Dairy']],
    ['Creamy Mushroom Pasta', 3, 319, ['V'], 'available', '1473093295043-cdd812d0e601', 'Penne tossed in a garlic cream sauce with sautéed mushrooms and parmesan.', ['Penne', 'Mushroom', 'Cream', 'Parmesan', 'Garlic'], ['Gluten', 'Dairy']],
    ['Palak Paneer', 3, 299, ['V', 'GF'], 'available', '1565557623262-b51c2513a641', 'Soft paneer cubes in a smooth, lightly spiced spinach gravy.', ['Spinach', 'Paneer', 'Onion', 'Cream', 'Spices'], ['Dairy']],

    ['Margherita Classic', 4, 349, ['V'], 'available', '1574071318508-1cdbab80d002', 'San Marzano tomato sauce, fresh mozzarella and basil on a thin crispy crust.', ['Pizza dough', 'Tomato sauce', 'Mozzarella', 'Basil'], ['Gluten', 'Dairy']],
    ['Pepperoni Feast', 4, 449, ['N', 'SP'], 'available', '1565299624946-b28f40a0ae38', 'Loaded with spicy pepperoni, mozzarella and oregano.', ['Pizza dough', 'Tomato sauce', 'Mozzarella', 'Pepperoni'], ['Gluten', 'Dairy']],
    ['Farmhouse Veggie Pizza', 4, 399, ['V'], 'available', '1513104890138-7c749659a591', 'Capsicum, mushroom, olives and onion on a rich tomato base.', ['Pizza dough', 'Mozzarella', 'Capsicum', 'Mushroom', 'Olives', 'Onion'], ['Gluten', 'Dairy']],
    ['BBQ Chicken Pizza', 4, 469, ['N', 'CH'], 'out', '1594007654729-407eedc4be65', 'Smoky BBQ sauce, grilled chicken, red onion and mozzarella.', ['Pizza dough', 'BBQ sauce', 'Chicken', 'Onion', 'Mozzarella'], ['Gluten', 'Dairy']],

    ['Classic Beef Burger', 5, 369, ['N'], 'available', '1568901346375-23c9450c58cd', 'Flame-grilled beef patty, cheddar, pickles and house sauce in a brioche bun.', ['Beef patty', 'Brioche bun', 'Cheddar', 'Lettuce', 'Tomato', 'Pickles'], ['Gluten', 'Dairy', 'Egg']],
    ['Crispy Chicken Burger', 5, 329, ['N', 'SP'], 'available', '1550547660-d9450f859349', 'Buttermilk-fried chicken fillet with lettuce and spicy mayo.', ['Chicken fillet', 'Burger bun', 'Lettuce', 'Spicy mayo'], ['Gluten', 'Egg']],
    ['Veggie Bean Burger', 5, 299, ['VG', 'DF'], 'available', '1520072959219-c595dc870360', 'Black bean and corn patty with avocado, lettuce and tomato.', ['Black bean patty', 'Vegan bun', 'Avocado', 'Lettuce', 'Tomato'], ['Gluten', 'Soy']],
    ['Paneer Tikka Burger', 5, 309, ['V', 'SP'], 'new', '1551782450-a2132b4ba21d', 'Crisp paneer patty with mint chutney, onion rings and lettuce.', ['Paneer patty', 'Burger bun', 'Mint chutney', 'Onion'], ['Gluten', 'Dairy']],

    ['Chocolate Lava Cake', 6, 229, ['V', 'CH'], 'available', '1578985545062-69928b1d9587', 'Warm dark chocolate cake with a molten centre, served with vanilla ice cream.', ['Dark chocolate', 'Butter', 'Eggs', 'Flour', 'Sugar'], ['Gluten', 'Dairy', 'Egg']],
    ['New York Cheesecake', 6, 259, ['V'], 'available', '1565958011703-44f9829ba187', 'Creamy baked cheesecake on a biscuit base with berry compote.', ['Cream cheese', 'Biscuit base', 'Sugar', 'Berry compote'], ['Gluten', 'Dairy', 'Egg']],
    ['Gulab Jamun (2 pcs)', 6, 119, ['V'], 'available', '1601303516534-bf4e5d1d5bd2', 'Soft milk dumplings soaked in cardamom and rose syrup.', ['Khoya', 'Sugar syrup', 'Cardamom', 'Rose water'], ['Dairy', 'Gluten']],
    ['Vegan Mango Sorbet', 6, 149, ['VG', 'GF', 'DF'], 'available', '1488900128323-21503983a07e', 'Refreshing sorbet made with ripe Alphonso mangoes and lime.', ['Mango', 'Sugar', 'Lime'], [], true],

    ['Fresh Lime Soda', 7, 99, ['VG', 'GF', 'DF'], 'available', '1513558161293-cdaf765ed2fd', 'Freshly squeezed lime with soda and mint - sweet, salted or mixed.', ['Lime', 'Soda', 'Sugar', 'Mint'], []],
    ['Cold Coffee Frappe', 7, 179, ['V'], 'available', '1461023058943-07fcbe16d735', 'Chilled espresso blended with milk and a scoop of vanilla ice cream.', ['Coffee', 'Milk', 'Ice cream', 'Sugar'], ['Dairy']],
    ['Mango Lassi', 7, 139, ['V', 'GF'], 'available', '1527661591475-527312dd65f5', 'Thick, chilled yogurt drink blended with sweet mango and cardamom.', ['Mango', 'Yogurt', 'Sugar', 'Cardamom'], ['Dairy']],
    ['Masala Chai', 7, 69, ['V', 'GF'], 'available', '1571934811356-5cc061b6821f', 'Strong Assam tea simmered with ginger, cardamom and milk.', ['Tea leaves', 'Milk', 'Ginger', 'Cardamom', 'Sugar'], ['Dairy']],

    ["Chef's Tasting Platter", 8, 799, ['N', 'CH'], 'available', '1555939594-58d7cb561ad1', 'A sharing platter of grilled prawns, paneer tikka, chicken wings and three dips.', ['Prawns', 'Paneer', 'Chicken wings', 'Dips'], ['Shellfish', 'Dairy']],
    ['Truffle Mushroom Risotto', 8, 489, ['V', 'GF', 'CH'], 'new', '1476124369491-e7addf5db371', 'Creamy arborio risotto with wild mushrooms, parmesan and truffle oil.', ['Arborio rice', 'Mushroom', 'Truffle oil', 'Parmesan', 'White wine'], ['Dairy'], true],
    ['Slow-Cooked Lamb Shank', 8, 699, ['N', 'GF', 'CH'], 'limited', '1544025162-d76694265947', 'Lamb shank braised for 8 hours in red wine jus, served with garlic mash.', ['Lamb shank', 'Red wine jus', 'Potato mash', 'Herbs'], ['Dairy'], true]
  ];
  /* Items 14 (biryani) and 28 (sorbet) / 34 / 35 are daily specials */
  const dailyIdx = [13, 27, 33, 34];

  const items = rows.map((r, i) => ({
    id: 'ITM-' + pad(i + 1),
    name: r[0],
    description: r[6],
    category_id: 'CAT-' + pad(r[1]),
    price: r[2],
    dietary_tags: r[3].map(k => T[k]),
    image: IMG(r[5]),
    status: r[4],
    ingredients: r[7],
    allergens: r[8],
    daily_special: dailyIdx.includes(i),
    auto_status: false,          // true when inventory changed the status automatically
    created_at: nowIso,
    updated_at: nowIso
  }));
  const byName = n => items.find(i => i.name === n);

  /* ---------- Inventory ---------- */
  // [ingredient, quantity, unit, reorder level, related item name, usage per order]
  const invRows = [
    ['Paneer', 8, 'kg', 3, 'Paneer Tikka', 0.15],
    ['Chicken wings', 6, 'kg', 4, 'Peri-Peri Chicken Wings', 0.3],
    ['Squid (calamari)', 1.2, 'kg', 2, 'Crispy Calamari', 0.2],
    ['Salmon fillet', 1.8, 'kg', 2, 'Grilled Salmon with Lemon Butter', 0.22],
    ['Chicken (pizza topping)', 0, 'kg', 2, 'BBQ Chicken Pizza', 0.15],
    ['Lamb shank', 3, 'pcs', 3, 'Slow-Cooked Lamb Shank', 1],
    ['Mozzarella cheese', 12, 'kg', 5, 'Margherita Classic', 0.12],
    ['Pepperoni', 4, 'kg', 2, 'Pepperoni Feast', 0.08],
    ['Basmati rice', 25, 'kg', 10, 'Hyderabadi Chicken Biryani', 0.2],
    ['Chicken (curry cut)', 14, 'kg', 5, 'Butter Chicken', 0.25],
    ['Black lentils (urad)', 9, 'kg', 4, 'Dal Makhani', 0.12],
    ['Beef patties', 40, 'pcs', 15, 'Classic Beef Burger', 1],
    ['Burger buns', 60, 'pcs', 20, 'Crispy Chicken Burger', 1],
    ['Avocados', 20, 'pcs', 10, 'Quinoa Avocado Bowl', 0.5],
    ['Truffle oil', 300, 'ml', 200, 'Truffle Mushroom Risotto', 10],
    ['Mangoes (Alphonso)', 15, 'kg', 6, 'Vegan Mango Sorbet', 0.25],
    ['Dark chocolate', 5, 'kg', 2, 'Chocolate Lava Cake', 0.06],
    ['Coffee beans', 4, 'kg', 1.5, 'Cold Coffee Frappe', 0.02],
    ['Cooking oil', 6, 'l', 10, null, 0],
    ['Saffron', 40, 'g', 50, null, 0],
    ['Black pepper', 3, 'kg', 1, null, 0]
  ];
  const inventory = invRows.map((r, i) => ({
    id: 'ING-' + pad(i + 1),
    ingredient_name: r[0], quantity: r[1], unit: r[2], reorder_level: r[3],
    item_id: r[4] ? byName(r[4]).id : null,
    usage_per_order: r[5]
  }));

  /* Keep item statuses consistent with the sample stock levels */
  ['Crispy Calamari', 'Grilled Salmon with Lemon Butter', 'BBQ Chicken Pizza', 'Slow-Cooked Lamb Shank']
    .forEach(n => { byName(n).auto_status = true; });

  /* Inventory log (usage history) */
  const inventory_log = [];
  const rnd = mulberry32(2024);
  let logN = 0;
  inventory.forEach((ing, i) => {
    inventory_log.push({
      id: 'LOG-' + pad(++logN, 4), inventory_id: ing.id, change: ing.quantity, type: 'restock',
      note: 'Opening stock (sample data)', date: seedDate(-7) + 'T09:00:00.000Z', by: 'System'
    });
    if (ing.item_id) {
      for (let d = 1; d <= 3; d++) {
        const used = Math.round(ing.usage_per_order * (4 + rnd() * 10) * 100) / 100;
        inventory_log.push({
          id: 'LOG-' + pad(++logN, 4), inventory_id: ing.id, change: -used, type: 'usage',
          note: 'Kitchen usage (sample data)', date: seedDate(-d) + 'T18:00:00.000Z', by: 'System'
        });
      }
    }
  });

  /* ---------- Pricing offers ---------- */
  const mk = (n, item, title, type, value, start, end, active) => {
    const it = byName(item);
    let sp = type === 'percent' ? it.price * (1 - value / 100) : type === 'amount' ? it.price - value : value;
    sp = Math.round((sp + Number.EPSILON) * 100) / 100;
    return {
      id: 'PRC-' + pad(n), item_id: it.id, title, price: it.price, special_price: sp,
      discount_type: type, discount_value: value, start_date: seedDate(start), end_date: seedDate(end), is_active: active
    };
  };
  const pricing = [
    mk(1, 'Margherita Classic', 'Weekend Pizza Offer', 'percent', 20, -5, 25, true),
    mk(2, 'Classic Beef Burger', 'Burger Week Special Price', 'special', 299, -2, 12, true),
    mk(3, 'Cold Coffee Frappe', 'Happy Hour Coffee', 'percent', 15, 3, 10, true),
    mk(4, 'Gulab Jamun (2 pcs)', 'Festival Sweet Offer', 'percent', 10, -40, -10, true),
    mk(5, 'Classic Caesar Salad', 'Healthy Lunch Deal', 'amount', 30, -3, 20, false)
  ];

  /* ---------- Analytics (SIMULATED sample data for the last 30 days) ---------- */
  const analytics = [];
  const r2 = mulberry32(7);
  let anN = 0;
  items.forEach((it, idx) => {
    let weight = 0.35 + r2() * 1.3;
    if (it.dietary_tags.includes(T.CH)) weight *= 1.3;
    if (['Butter Chicken', 'Hyderabadi Chicken Biryani', 'Margherita Classic', 'Classic Beef Burger', 'Masala Chai', 'Paneer Tikka'].includes(it.name)) weight *= 1.6;
    if (it.status === 'out') weight *= 0.6;
    for (let d = 29; d >= 0; d--) {
      const date = seedDate(-d);
      const weekday = new Date(date + 'T00:00:00').getDay();
      const dayFactor = (weekday === 0 || weekday === 6) ? 1.45 : 1;
      const views = Math.round(35 * weight * dayFactor * (0.7 + r2() * 0.6));
      const orders = Math.round(views * (0.08 + r2() * 0.14));
      analytics.push({
        id: 'AN-' + pad(++anN, 4), item_id: it.id, views, orders,
        revenue: Math.round(orders * it.price * 100) / 100, date, simulated: true
      });
    }
  });

  /* ---------- Users (DEMO ONLY - plain text passwords are NOT secure) ---------- */
  const users = [
    { id: 'USR-001', username: 'admin', password: 'Admin@123', role: 'admin', name: 'Aarav Admin', created_date: nowIso },
    { id: 'USR-002', username: 'manager', password: 'Manager@123', role: 'manager', name: 'Meera Manager', created_date: nowIso },
    { id: 'USR-003', username: 'staff', password: 'Staff@123', role: 'staff', name: 'Sanjay Staff', created_date: nowIso }
  ];

  /* ---------- First menu version ---------- */
  const versions = [{
    id: 'VER-001', version_number: 1,
    changes: [{ type: 'system', text: 'Initial menu created with ' + items.length + ' items in ' + categories.length + ' categories' }],
    created_date: nowIso, created_by: 'System', note: 'Initial version',
    snapshot: JSON.parse(JSON.stringify({ categories, items, pricing, tags }))
  }];

  return {
    categories, items, inventory, inventory_log, pricing, versions, analytics, users, tags,
    settings: { restaurant_name: 'Rosewood Kitchen', tagline: 'Fresh flavours, crafted daily' },
    counters: {
      CAT: categories.length, TAG: tags.length, ITM: items.length, ING: inventory.length,
      PRC: pricing.length, VER: 1, AN: analytics.length, USR: users.length, LOG: logN
    }
  };
}

/* ==========================================================================
   Store — load / save / reset / unique IDs
   ========================================================================== */
const Store = {
  KEY: 'menupro_db_v1',
  db: null,

  /* Load data from localStorage (or create sample data the first time) */
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.categories)) {
          this.db = parsed;
          return this.db;
        }
      }
    } catch (err) {
      console.warn('Saved data could not be read, creating fresh sample data.', err);
    }
    this.db = buildSeedData();
    this.save();
    return this.db;
  },

  /* Save everything. Returns true on success, false if the browser refused. */
  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.db));
      return true;
    } catch (err) {
      console.error('Could not save to localStorage', err);
      if (window.UI) UI.toast('Could not save data - browser storage may be full.', 'error');
      return false;
    }
  },

  /* Delete everything and go back to the original sample data */
  reset() {
    localStorage.removeItem(this.KEY);
    this.db = buildSeedData();
    this.save();
  },

  /* Create a unique ID such as ITM-036. Counters only go up, so an ID is never reused. */
  nextId(prefix, width = 3) {
    const c = this.db.counters;
    c[prefix] = (c[prefix] || 0) + 1;
    return prefix + '-' + String(c[prefix]).padStart(width, '0');
  }
};
