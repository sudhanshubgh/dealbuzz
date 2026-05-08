// ===== SHARED CONSTANTS =====
const DEFAULT_SETTINGS = {
  storeName: 'DealBuzz',
  tagline: 'Best Deals Curated Daily',
  amazonTag: '',
  wishlinkUser: '',
  currency: '₹',
  disclosure: 'This site earns commissions from qualifying purchases through affiliate links.'
};

const DEFAULT_CATEGORIES = [
  { emoji: '📱', name: 'Tech & Gadgets' },
  { emoji: '🏠', name: 'Home & Kitchen' },
  { emoji: '👗', name: 'Fashion' },
  { emoji: '💄', name: 'Beauty & Personal Care' },
  { emoji: '📚', name: 'Books' },
  { emoji: '🏋️', name: 'Sports & Fitness' },
  { emoji: '🎮', name: 'Gaming' },
  { emoji: '👶', name: 'Baby & Kids' },
  { emoji: '🛒', name: 'Grocery & Food' },
  { emoji: '📦', name: 'Other' }
];

const CAT_EMOJIS = {
  'Tech & Gadgets': '📱', 'Home & Kitchen': '🏠', 'Fashion': '👗',
  'Beauty & Personal Care': '💄', 'Books': '📚', 'Sports & Fitness': '🏋️',
  'Gaming': '🎮', 'Baby & Kids': '👶', 'Grocery & Food': '🛒', 'Other': '📦'
};

// ===== PLATFORM HELPERS =====
function detectPlatformFromUrl(url) {
  if (!url) return 'other';
  const u = url.toLowerCase();
  if (u.includes('amazon.in') || u.includes('amazon.com') || u.includes('amzn') || u.includes('amzn.to')) return 'amazon';
  if (u.includes('wishlink') || u.includes('wsh.lnk')) return 'wishlink';
  if (u.includes('flipkart')) return 'flipkart';
  if (u.includes('meesho')) return 'meesho';
  if (u.includes('myntra')) return 'myntra';
  if (u.includes('nykaa')) return 'nykaa';
  return 'other';
}

function getPlatformLabel(platform) {
  const labels = {
    amazon: '🛒 Amazon', wishlink: '💫 Wishlink', flipkart: '🔵 Flipkart',
    meesho: '💜 Meesho', myntra: '🛍 Myntra', nykaa: '🌸 Nykaa', other: '🔗 Shop'
  };
  return labels[platform] || labels.other;
}

function formatPrice(price, currency) {
  currency = currency || '₹';
  if (!price) return '';
  return currency + Number(price).toLocaleString('en-IN');
}

function starsHtml(rating) {
  if (!rating) return '';
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  let s = '';
  for (let i = 0; i < full; i++) s += '★';
  if (half) s += '½';
  const empty = 5 - full - (half ? 1 : 0);
  for (let i = 0; i < empty; i++) s += '☆';
  return s;
}

// ===== WISHLIST (local to visitor's browser) =====
function getWishlist() {
  try { return JSON.parse(localStorage.getItem('dealbuzz_wishlist')) || []; }
  catch { return []; }
}
function saveWishlist(list) {
  localStorage.setItem('dealbuzz_wishlist', JSON.stringify(list));
}

// ===== FIREBASE FIRESTORE HELPERS =====
// `db` is set globally in each HTML page after firebase.initializeApp()

async function fbGetProducts() {
  const snap = await db.collection('products').orderBy('createdAt', 'desc').get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function fbSaveProduct(product) {
  const { id, ...data } = product;
  data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
  if (id) {
    await db.collection('products').doc(id).set(data, { merge: true });
    return id;
  } else {
    data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    const ref = await db.collection('products').add(data);
    return ref.id;
  }
}

async function fbDeleteProduct(id) {
  await db.collection('products').doc(id).delete();
}

async function fbGetSettings() {
  const snap = await db.collection('settings').doc('main').get();
  return snap.exists ? { ...DEFAULT_SETTINGS, ...snap.data() } : DEFAULT_SETTINGS;
}

async function fbSaveSettings(settings) {
  await db.collection('settings').doc('main').set(settings);
}

async function fbGetCategories() {
  const snap = await db.collection('categories').doc('list').get();
  if (snap.exists && snap.data().items && snap.data().items.length) return snap.data().items;
  return DEFAULT_CATEGORIES;
}

async function fbSaveCategories(cats) {
  await db.collection('categories').doc('list').set({ items: cats });
}

// ===== STOREFRONT JS (index.html only) =====
if (!document.querySelector('.admin-body')) {
  let allProducts = [];
  let filteredProducts = [];
  let activeCategory = 'all';
  let currentSort = 'default';
  let wishlist = getWishlist();
  let wishlistOpen = false;
  let storeSettings = { ...DEFAULT_SETTINGS };

  async function initStore() {
    showSkeletons();
    try {
      [allProducts, storeSettings] = await Promise.all([fbGetProducts(), fbGetSettings()]);
    } catch (e) {
      console.error('Firebase error:', e);
      document.getElementById('productsGrid').innerHTML = '';
      const empty = document.getElementById('emptyState');
      if (empty) {
        empty.style.display = 'block';
        empty.innerHTML = `
          <div class="empty-icon">⚙️</div>
          <h3>Firebase not configured yet</h3>
          <p>Edit <strong>firebase-config.js</strong> with your project credentials to get started.</p>
          <a href="https://console.firebase.google.com" target="_blank" class="btn-primary">Open Firebase Console →</a>`;
      }
      return;
    }
    filteredProducts = [...allProducts];
    document.title = storeSettings.storeName + ' — Best Affiliate Deals';
    updateWishlistCount();
    renderCategories();
    renderFilterTabs();
    renderProducts();
    updateHeroStats();

    // Real-time listener — updates store automatically when admin adds/edits products
    db.collection('products').orderBy('createdAt', 'desc').onSnapshot(snap => {
      allProducts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      applyFiltersAndRender();
      updateHeroStats();
      renderCategories();
      renderFilterTabs();
    });
  }

  function showSkeletons() {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;
    grid.innerHTML = Array(8).fill(0).map(() => `
      <div class="product-card skeleton-card">
        <div class="skeleton-img"></div>
        <div class="skeleton-body">
          <div class="skeleton-line" style="width:40%"></div>
          <div class="skeleton-line" style="width:85%"></div>
          <div class="skeleton-line" style="width:60%"></div>
          <div class="skeleton-btn"></div>
        </div>
      </div>`).join('');
  }

  function updateHeroStats() {
    const el1 = document.getElementById('totalProductsStat');
    const el2 = document.getElementById('totalCatsStat');
    if (el1) el1.textContent = allProducts.length;
    if (el2) el2.textContent = new Set(allProducts.map(p => p.category).filter(Boolean)).size;
  }

  function renderCategories() {
    const grid = document.getElementById('categoriesGrid');
    if (!grid) return;
    const catCounts = {};
    allProducts.forEach(p => { if (p.category) catCounts[p.category] = (catCounts[p.category] || 0) + 1; });
    const used = DEFAULT_CATEGORIES.filter(c => catCounts[c.name] > 0);
    if (!used.length) { grid.innerHTML = '<p style="color:#888;grid-column:1/-1">No products yet.</p>'; return; }
    grid.innerHTML = used.map(cat => `
      <div class="cat-card" onclick="filterByCategory('${cat.name}')">
        <div class="cat-emoji">${cat.emoji}</div>
        <div class="cat-name">${cat.name}</div>
        <div class="cat-count">${catCounts[cat.name] || 0} items</div>
      </div>`).join('');
  }

  function renderFilterTabs() {
    const container = document.getElementById('filterTabs');
    if (!container) return;
    const cats = [...new Set(allProducts.map(p => p.category).filter(Boolean))];
    container.querySelectorAll('.filter-tab:not([onclick*="all"])').forEach(e => e.remove());
    cats.forEach(cat => {
      const btn = document.createElement('button');
      btn.className = 'filter-tab';
      btn.textContent = (CAT_EMOJIS[cat] || '') + ' ' + cat;
      btn.setAttribute('onclick', `filterByCategory('${cat}')`);
      container.appendChild(btn);
    });
  }

  function filterByCategory(cat) {
    activeCategory = cat;
    document.querySelectorAll('.filter-tab').forEach(btn => {
      btn.classList.toggle('active', btn.textContent.includes(cat === 'all' ? 'All' : cat));
    });
    document.querySelectorAll('.cat-card').forEach(card => {
      card.classList.toggle('active', card.querySelector('.cat-name')?.textContent === cat);
    });
    applyFiltersAndRender();
  }

  function filterProducts() { applyFiltersAndRender(); }
  function sortProducts(val) { currentSort = val; applyFiltersAndRender(); }

  function applyFiltersAndRender() {
    const search = (document.getElementById('searchInput')?.value || '').toLowerCase();
    filteredProducts = allProducts.filter(p => {
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
      const matchSearch = !search ||
        p.name?.toLowerCase().includes(search) ||
        p.brand?.toLowerCase().includes(search) ||
        p.description?.toLowerCase().includes(search) ||
        p.tags?.toLowerCase().includes(search);
      return matchCat && matchSearch;
    });
    if (currentSort === 'price-low') filteredProducts.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (currentSort === 'price-high') filteredProducts.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (currentSort === 'rating') filteredProducts.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (currentSort === 'newest') filteredProducts.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderProducts();
  }

  function renderProducts() {
    const grid = document.getElementById('productsGrid');
    const empty = document.getElementById('emptyState');
    if (!grid) return;
    if (!filteredProducts.length) {
      grid.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';
    const currency = storeSettings.currency || '₹';
    grid.innerHTML = filteredProducts.map(p => productCardHtml(p, currency)).join('');
  }

  function productCardHtml(p, currency) {
    const inWishlist = wishlist.includes(p.id);
    const discount = p.originalPrice && p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : (p.discount || 0);
    const badges = [];
    if (p.hot) badges.push('<span class="badge badge-hot">🔥 HOT</span>');
    if (p.new) badges.push('<span class="badge badge-new">NEW</span>');
    if (p.featured) badges.push('<span class="badge badge-featured">⭐ FEATURED</span>');
    if (p.stock === 'limited') badges.push('<span class="badge badge-limited">LIMITED</span>');
    if (discount >= 20) badges.push(`<span class="badge badge-discount">${discount}% OFF</span>`);
    const imgHtml = p.image
      ? `<img src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.parentElement.innerHTML='<div class=\\'product-img-placeholder\\'>${CAT_EMOJIS[p.category] || '🛍️'}</div>'">`
      : `<div class="product-img-placeholder">${CAT_EMOJIS[p.category] || '🛍️'}</div>`;
    return `
      <div class="product-card" onclick="openModal('${p.id}')">
        <div class="product-card-image">
          ${imgHtml}
          ${badges.length ? `<div class="product-badges">${badges.join('')}</div>` : ''}
          <div class="platform-tag">${getPlatformLabel(p.platform)}</div>
          <button class="wishlist-heart ${inWishlist ? 'active' : ''}" onclick="event.stopPropagation(); toggleWishlistItem('${p.id}')" title="${inWishlist ? 'Remove' : 'Add to wishlist'}">
            ${inWishlist ? '❤️' : '🤍'}
          </button>
        </div>
        <div class="product-card-body">
          ${p.brand ? `<div class="product-brand">${p.brand}</div>` : ''}
          <div class="product-name">${p.name}</div>
          ${p.rating ? `<div class="product-rating"><span class="stars">${starsHtml(p.rating)}</span><span class="rating-count">${p.rating}</span></div>` : ''}
          <div class="product-price-row">
            <span class="product-price">${formatPrice(p.price, currency)}</span>
            ${p.originalPrice ? `<span class="product-original">${formatPrice(p.originalPrice, currency)}</span>` : ''}
            ${discount ? `<span class="product-discount-pct">-${discount}%</span>` : ''}
          </div>
          <button class="btn-buy ${p.stock === 'outofstock' ? 'outofstock' : ''}" onclick="event.stopPropagation(); buyNow('${p.affiliateLink}')">
            ${p.stock === 'outofstock' ? '❌ Out of Stock' : '🛒 Buy Now'}
          </button>
        </div>
      </div>`;
  }

  function buyNow(link) {
    if (!link || link === 'undefined') { alert('No affiliate link for this product.'); return; }
    window.open(link, '_blank', 'noopener');
  }

  function toggleWishlistItem(id) {
    if (wishlist.includes(id)) wishlist = wishlist.filter(i => i !== id);
    else wishlist.push(id);
    saveWishlist(wishlist);
    updateWishlistCount();
    renderProducts();
    if (wishlistOpen) renderWishlistDrawer();
  }

  function updateWishlistCount() {
    const el = document.getElementById('wishlistCount');
    if (el) el.textContent = wishlist.length;
  }

  function toggleWishlist() {
    wishlistOpen = !wishlistOpen;
    document.getElementById('wishlistDrawer')?.classList.toggle('open', wishlistOpen);
    document.getElementById('overlay')?.classList.toggle('open', wishlistOpen);
    if (wishlistOpen) renderWishlistDrawer();
  }

  function renderWishlistDrawer() {
    const body = document.getElementById('wishlistBody');
    if (!body) return;
    const products = allProducts.filter(p => wishlist.includes(p.id));
    if (!products.length) {
      body.innerHTML = '<div class="empty-wishlist"><p>🤍</p><p>Your wishlist is empty</p></div>';
      return;
    }
    body.innerHTML = products.map(p => `
      <div class="wishlist-item">
        ${p.image ? `<img src="${p.image}" alt="${p.name}" onerror="this.style.display='none'">` : `<div style="width:64px;height:64px;background:#f0f0f0;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:24px">${CAT_EMOJIS[p.category] || '🛍️'}</div>`}
        <div class="wishlist-item-info">
          <strong>${p.name}</strong>
          <span>${formatPrice(p.price, storeSettings.currency)}</span>
        </div>
        <button class="wishlist-remove" onclick="toggleWishlistItem('${p.id}')">✕</button>
      </div>`).join('');
  }

  function closeAll() {
    wishlistOpen = false;
    document.getElementById('wishlistDrawer')?.classList.remove('open');
    document.getElementById('overlay')?.classList.remove('open');
  }

  function openModal(id) {
    const p = allProducts.find(x => x.id === id);
    if (!p) return;
    const currency = storeSettings.currency || '₹';
    const discount = p.originalPrice && p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
    const inWishlist = wishlist.includes(id);
    const mc = document.getElementById('modalContent');
    const tags = p.tags ? p.tags.split(',').map(t => `<span class="modal-tag">${t.trim()}</span>`).join('') : '';
    mc.innerHTML = `
      <div class="modal-grid">
        <div class="modal-img">
          ${p.image ? `<img src="${p.image}" alt="${p.name}" onerror="this.parentElement.innerHTML='<div style=\\'font-size:64px;opacity:0.3\\'>${CAT_EMOJIS[p.category] || '🛍️'}</div>'">` : `<div style="font-size:64px;opacity:0.3">${CAT_EMOJIS[p.category] || '🛍️'}</div>`}
        </div>
        <div class="modal-info">
          ${p.brand ? `<div class="modal-info-brand">${p.brand}</div>` : ''}
          <h2 class="modal-info-name">${p.name}</h2>
          ${p.rating ? `<div class="product-rating"><span class="stars" style="font-size:16px">${starsHtml(p.rating)}</span><span class="rating-count">${p.rating}/5</span></div>` : ''}
          ${p.description ? `<p class="modal-desc">${p.description}</p>` : ''}
          <div class="modal-price-row">
            <span class="modal-price">${formatPrice(p.price, currency)}</span>
            ${p.originalPrice ? `<span class="modal-original">${formatPrice(p.originalPrice, currency)}</span>` : ''}
            ${discount ? `<span class="modal-savings">Save ${discount}%</span>` : ''}
          </div>
          <div class="modal-actions">
            <button class="modal-btn-buy" onclick="buyNow('${p.affiliateLink}')">
              🛒 Buy on ${getPlatformLabel(p.platform)} ↗
            </button>
            <button class="modal-btn-wishlist" id="modalWish" onclick="toggleWishlistItem('${p.id}'); document.getElementById('modalWish').textContent = wishlist.includes('${p.id}') ? '❤️' : '🤍'">
              ${inWishlist ? '❤️' : '🤍'}
            </button>
          </div>
          ${tags ? `<div class="modal-tags">${tags}</div>` : ''}
        </div>
      </div>`;
    document.getElementById('modalOverlay')?.classList.add('open');
  }

  function closeModal() {
    document.getElementById('modalOverlay')?.classList.remove('open');
  }

  function toggleSearch() {
    const bar = document.getElementById('searchBar');
    bar?.classList.toggle('open');
    if (bar?.classList.contains('open')) document.getElementById('searchInput')?.focus();
  }

  window.addEventListener('DOMContentLoaded', initStore);
}
