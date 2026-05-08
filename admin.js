// ===== FIREBASE AUTH =====
// auth and db are initialised in admin.html after firebase.initializeApp()

function doLogin() {
  const email = document.getElementById('loginUser')?.value?.trim();
  const pass  = document.getElementById('loginPass')?.value;
  const errEl = document.getElementById('loginError');
  const btn   = document.querySelector('.login-btn');
  const card  = document.querySelector('.login-card');

  if (!email || !pass) { errEl.textContent = 'Please enter email and password.'; return; }

  btn.textContent = 'Signing in…';
  btn.disabled = true;
  errEl.textContent = '';

  auth.signInWithEmailAndPassword(email, pass)
    .then(() => { /* onAuthStateChanged handles the rest */ })
    .catch(err => {
      btn.textContent = 'Sign In →';
      btn.disabled = false;
      errEl.textContent = '❌ ' + friendlyAuthError(err.code);
      card?.classList.remove('shake');
      void card?.offsetWidth;
      card?.classList.add('shake');
      document.getElementById('loginPass').value = '';
      document.getElementById('loginPass').focus();
      setTimeout(() => card?.classList.remove('shake'), 500);
    });
}

function friendlyAuthError(code) {
  const map = {
    'auth/user-not-found':    'No account found with this email.',
    'auth/wrong-password':    'Incorrect password.',
    'auth/invalid-email':     'Invalid email address.',
    'auth/too-many-requests': 'Too many attempts. Try again later.',
    'auth/invalid-credential':'Incorrect email or password.'
  };
  return map[code] || 'Login failed. Check credentials.';
}

function doLogout() {
  if (!confirm('Log out of admin panel?')) return;
  auth.signOut();
}

function togglePw() {
  const input = document.getElementById('loginPass');
  input.type = input.type === 'password' ? 'text' : 'password';
}

function changePassword() {
  const newPass     = document.getElementById('new-password')?.value;
  const confirmPass = document.getElementById('confirm-password')?.value;
  const msg         = document.getElementById('credMsg');

  if (newPass.length < 6)      { showMsg(msg, '❌ Password must be at least 6 characters.', 'error'); return; }
  if (newPass !== confirmPass) { showMsg(msg, '❌ Passwords do not match.', 'error'); return; }

  auth.currentUser.updatePassword(newPass)
    .then(() => {
      showMsg(msg, '✅ Password updated successfully!', 'success');
      showToast('Password updated!', 'success');
      document.getElementById('new-password').value = '';
      document.getElementById('confirm-password').value = '';
      setTimeout(() => { if (msg) msg.textContent = ''; }, 4000);
    })
    .catch(err => {
      if (err.code === 'auth/requires-recent-login') {
        showMsg(msg, '❌ Session too old. Log out and back in, then try again.', 'error');
      } else {
        showMsg(msg, '❌ ' + err.message, 'error');
      }
    });
}

// ===== ADMIN STATE =====
let editingId  = null;
let adminReady = false;
let cachedSettings = { ...DEFAULT_SETTINGS };

// ===== AUTH STATE LISTENER =====
window.addEventListener('DOMContentLoaded', () => {
  auth.onAuthStateChanged(user => {
    if (user) {
      document.getElementById('loginGate').style.display  = 'none';
      document.getElementById('adminApp').style.display   = 'block';
      document.getElementById('adminUserEmail').textContent = user.email;
      if (!adminReady) { adminReady = true; initAdmin(); }
    } else {
      document.getElementById('loginGate').style.display  = 'block';
      document.getElementById('adminApp').style.display   = 'none';
      adminReady = false;
      const btn = document.querySelector('.login-btn');
      if (btn) { btn.textContent = 'Sign In →'; btn.disabled = false; }
      setTimeout(() => document.getElementById('loginUser')?.focus(), 100);
    }
  });
});

// ===== INIT ADMIN =====
async function initAdmin() {
  try {
    cachedSettings = await fbGetSettings();
  } catch(e) { console.warn('Settings load failed', e); }
  loadSettingsForm();
  await renderDashboard();
  renderManageTable();
  renderCategoriesList();
}

// ===== NAVIGATION =====
function showSection(name) {
  document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.admin-nav-item').forEach(n => n.classList.remove('active'));
  const sec = document.getElementById('sec-' + name);
  if (sec) sec.classList.add('active');
  document.querySelectorAll('.admin-nav-item').forEach(item => {
    if (item.getAttribute('onclick')?.includes(name)) item.classList.add('active');
  });
  if (name === 'manageProducts') renderManageTable();
  if (name === 'categories')     renderCategoriesList();
  if (name === 'dashboard')      renderDashboard();
  return false;
}

// ===== DASHBOARD =====
async function renderDashboard() {
  try {
    const products = await fbGetProducts();
    document.getElementById('dash-total').textContent    = products.length;
    document.getElementById('dash-cats').textContent     = new Set(products.map(p => p.category).filter(Boolean)).size;
    document.getElementById('dash-amazon').textContent   = products.filter(p => p.platform === 'amazon').length;
    document.getElementById('dash-wishlink').textContent = products.filter(p => p.platform === 'wishlink').length;

    const container = document.getElementById('recentProducts');
    if (!container) return;
    const recent = products.slice(0, 5);
    if (!recent.length) {
      container.innerHTML = '<p style="color:#888;text-align:center;padding:20px 0">No products yet. <a href="#" onclick="showSection(\'addProduct\')" style="color:var(--orange)">Add your first →</a></p>';
      return;
    }
    container.innerHTML = recent.map(p => `
      <div class="recent-item">
        <div class="recent-item-img">
          ${p.image ? `<img src="${p.image}" alt="${p.name}" onerror="this.style.display='none'">` : (CAT_EMOJIS[p.category] || '📦')}
        </div>
        <div class="recent-item-info">
          <strong>${p.name}</strong>
          <span>${p.category || ''} • ${getPlatformLabel(p.platform)}</span>
        </div>
        <span class="recent-item-price">${formatPrice(p.price, cachedSettings.currency)}</span>
      </div>`).join('');
  } catch(e) {
    console.error('Dashboard error', e);
    showToast('Failed to load dashboard data', 'error');
  }
}

function prefillLink() {
  const val = document.getElementById('quickLinkInput')?.value;
  if (val) { const af = document.getElementById('affiliateLink'); if (af) { af.value = val; detectPlatform(); } }
}

// ===== PLATFORM DETECTION =====
function detectPlatform() {
  const url      = document.getElementById('affiliateLink')?.value || '';
  const platform = detectPlatformFromUrl(url);
  const badge    = document.getElementById('platformBadge');
  const sel      = document.getElementById('prod-platform');
  if (!badge) return;
  if (!url) { badge.innerHTML = ''; badge.className = 'platform-badge'; return; }
  const labels = {
    amazon: '🛒 Amazon Affiliate Detected', wishlink: '💫 Wishlink Detected',
    flipkart: '🔵 Flipkart Detected', meesho: '💜 Meesho Detected', other: '🔗 Custom Link'
  };
  badge.textContent = labels[platform] || labels.other;
  badge.className   = `platform-badge ${platform}`;
  if (sel) sel.value = platform;
}

async function autoFetchProduct() {
  const url = document.getElementById('affiliateLink')?.value?.trim();
  if (!url) { showToast('Paste an affiliate link first', 'error'); return; }
  const spinner = document.getElementById('detectSpinner');
  const text    = document.getElementById('detectText');
  if (spinner) spinner.style.display = 'inline';
  if (text)    text.textContent = 'Detecting…';
  detectPlatform();
  await new Promise(r => setTimeout(r, 600));
  if (spinner) spinner.style.display = 'none';
  if (text)    text.textContent = 'Detect & Fill';
  showToast('Platform detected! Fill in product details below.', 'success');
}

// ===== PRICE AUTO-CALC =====
document.addEventListener('input', e => {
  if (e.target.id === 'prod-original-price' || e.target.id === 'prod-price') {
    const orig = parseFloat(document.getElementById('prod-original-price')?.value) || 0;
    const sale = parseFloat(document.getElementById('prod-price')?.value) || 0;
    const el   = document.getElementById('prod-discount');
    if (orig > 0 && sale > 0 && el) el.value = Math.round((1 - sale / orig) * 100);
  }
});

// ===== IMAGE PREVIEW =====
function previewImage() {
  const url     = document.getElementById('prod-image')?.value;
  const preview = document.getElementById('imagePreview');
  if (!preview) return;
  preview.innerHTML = url
    ? `<img src="${url}" onerror="this.parentElement.innerHTML='<span>Invalid URL</span>'" alt="Preview">`
    : '<span>No image</span>';
}

// ===== SAVE PRODUCT =====
async function saveProduct() {
  const name         = document.getElementById('prod-name')?.value?.trim();
  const price        = document.getElementById('prod-price')?.value;
  const affiliateLink = document.getElementById('affiliateLink')?.value?.trim();
  const category     = document.getElementById('prod-category')?.value;
  const msg          = document.getElementById('saveMessage');

  if (!name)          { showMsg(msg, 'Product name is required.', 'error'); return; }
  if (!price)         { showMsg(msg, 'Discounted price is required.', 'error'); return; }
  if (!affiliateLink) { showMsg(msg, 'Affiliate link is required.', 'error'); return; }
  if (!category)      { showMsg(msg, 'Please select a category.', 'error'); return; }

  const saveBtn = document.querySelector('#sec-addProduct .btn-admin-primary');
  if (saveBtn) { saveBtn.textContent = '⏳ Saving…'; saveBtn.disabled = true; }

  const product = {
    id: editingId || null,
    name,
    brand:         document.getElementById('prod-brand')?.value?.trim() || '',
    description:   document.getElementById('prod-desc')?.value?.trim() || '',
    price:         parseFloat(price),
    originalPrice: parseFloat(document.getElementById('prod-original-price')?.value) || null,
    discount:      parseInt(document.getElementById('prod-discount')?.value) || 0,
    category,
    rating:        parseFloat(document.getElementById('prod-rating')?.value) || null,
    platform:      document.getElementById('prod-platform')?.value || detectPlatformFromUrl(affiliateLink),
    affiliateLink,
    image:         document.getElementById('prod-image')?.value?.trim() || '',
    tags:          document.getElementById('prod-tags')?.value?.trim() || '',
    stock:         document.getElementById('prod-stock')?.value || 'instock',
    featured:      document.getElementById('prod-featured')?.checked || false,
    hot:           document.getElementById('prod-hot')?.checked || false,
    new:           document.getElementById('prod-new')?.checked || false,
  };

  try {
    await fbSaveProduct(product);
    showToast(editingId ? 'Product updated!' : 'Product added!', 'success');
    showMsg(msg, editingId ? '✅ Product updated!' : '✅ Product saved!', 'success');
    editingId = null;
    resetForm();
    renderDashboard();
    setTimeout(() => { if (msg) msg.textContent = ''; }, 3000);
  } catch(e) {
    console.error(e);
    showMsg(msg, '❌ Save failed: ' + e.message, 'error');
    showToast('Save failed', 'error');
  } finally {
    if (saveBtn) { saveBtn.textContent = '💾 Save Product'; saveBtn.disabled = false; }
  }
}

function resetForm() {
  editingId = null;
  ['affiliateLink','prod-name','prod-brand','prod-desc','prod-original-price',
   'prod-price','prod-discount','prod-rating','prod-image','prod-tags'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  ['prod-category','prod-platform','prod-stock'].forEach(id => {
    const el = document.getElementById(id); if (el) el.selectedIndex = 0;
  });
  ['prod-featured','prod-hot','prod-new'].forEach(id => {
    const el = document.getElementById(id); if (el) el.checked = false;
  });
  const badge = document.getElementById('platformBadge');
  if (badge) { badge.textContent = ''; badge.className = 'platform-badge'; }
  const preview = document.getElementById('imagePreview');
  if (preview) preview.innerHTML = '<span>No image</span>';
  const saveBtn = document.querySelector('#sec-addProduct .btn-admin-primary');
  if (saveBtn) { saveBtn.textContent = '💾 Save Product'; saveBtn.disabled = false; }
}

// ===== EDIT PRODUCT =====
async function editProduct(id) {
  showSection('addProduct');
  const products = await fbGetProducts();
  const p = products.find(x => x.id === id);
  if (!p) return;
  editingId = id;

  const set = (elId, val) => { const el = document.getElementById(elId); if (el) el.value = val || ''; };
  set('affiliateLink',         p.affiliateLink);
  set('prod-name',             p.name);
  set('prod-brand',            p.brand);
  set('prod-desc',             p.description);
  set('prod-original-price',   p.originalPrice);
  set('prod-price',            p.price);
  set('prod-discount',         p.discount);
  set('prod-category',         p.category);
  set('prod-rating',           p.rating);
  set('prod-platform',         p.platform);
  set('prod-image',            p.image);
  set('prod-tags',             p.tags);
  set('prod-stock',            p.stock);
  document.getElementById('prod-featured').checked = p.featured || false;
  document.getElementById('prod-hot').checked      = p.hot || false;
  document.getElementById('prod-new').checked      = p.new || false;
  detectPlatform();
  previewImage();
  const saveBtn = document.querySelector('#sec-addProduct .btn-admin-primary');
  if (saveBtn) saveBtn.textContent = '💾 Update Product';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== DELETE PRODUCT =====
async function deleteProduct(id) {
  if (!confirm('Delete this product? This cannot be undone.')) return;
  try {
    await fbDeleteProduct(id);
    renderManageTable();
    renderDashboard();
    showToast('Product deleted', 'error');
  } catch(e) {
    showToast('Delete failed: ' + e.message, 'error');
  }
}

// ===== MANAGE TABLE =====
async function renderManageTable() {
  const tbody = document.getElementById('productsTableBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:#888">⏳ Loading…</td></tr>';
  try {
    const search   = (document.getElementById('manageSearch')?.value || '').toLowerCase();
    const products = (await fbGetProducts()).filter(p =>
      !search || p.name?.toLowerCase().includes(search) || p.category?.toLowerCase().includes(search)
    );
    if (!products.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#888;padding:32px">No products found</td></tr>';
      return;
    }
    tbody.innerHTML = products.map(p => `
      <tr>
        <td>
          <div class="table-img">
            ${p.image ? `<img src="${p.image}" alt="${p.name}" onerror="this.style.display='none'">` : (CAT_EMOJIS[p.category] || '📦')}
          </div>
        </td>
        <td style="max-width:200px">
          <strong style="display:block;font-size:14px;line-height:1.3">${p.name}</strong>
          <small style="color:#888">${p.brand || ''}</small>
        </td>
        <td><span style="font-size:13px">${CAT_EMOJIS[p.category] || ''} ${p.category || '-'}</span></td>
        <td>
          <strong style="color:var(--orange)">${formatPrice(p.price, cachedSettings.currency)}</strong>
          ${p.originalPrice ? `<br><small style="color:#888;text-decoration:line-through">${formatPrice(p.originalPrice, cachedSettings.currency)}</small>` : ''}
        </td>
        <td><span style="font-size:12px">${getPlatformLabel(p.platform)}</span></td>
        <td><span class="status-badge status-${p.stock || 'instock'}">${p.stock === 'instock' ? 'In Stock' : p.stock === 'limited' ? 'Limited' : 'Out of Stock'}</span></td>
        <td>
          <div class="table-actions">
            <button class="table-btn btn-edit"   onclick="editProduct('${p.id}')">✏️ Edit</button>
            <button class="table-btn btn-delete" onclick="deleteProduct('${p.id}')">🗑 Delete</button>
          </div>
        </td>
      </tr>`).join('');
  } catch(e) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#FF3B30;padding:24px">Failed to load products: ${e.message}</td></tr>`;
  }
}

// ===== CATEGORIES =====
async function renderCategoriesList() {
  const list = document.getElementById('categoriesList');
  if (!list) return;
  const cats = await fbGetCategories();
  list.innerHTML = cats.map((cat, i) => `
    <div class="cat-list-item">
      <span style="font-size:22px">${cat.emoji}</span>
      <span>${cat.name}</span>
      <button class="cat-delete" onclick="deleteCategory(${i})">Remove</button>
    </div>`).join('');
}

async function addCategory() {
  const emoji = document.getElementById('newCatEmoji')?.value?.trim() || '📦';
  const name  = document.getElementById('newCatName')?.value?.trim();
  if (!name) { showToast('Enter a category name', 'error'); return; }
  const cats = await fbGetCategories();
  if (cats.find(c => c.name.toLowerCase() === name.toLowerCase())) {
    showToast('Category already exists', 'error'); return;
  }
  cats.push({ emoji, name });
  await fbSaveCategories(cats);
  const sel = document.getElementById('prod-category');
  if (sel) { const opt = document.createElement('option'); opt.value = name; opt.textContent = emoji + ' ' + name; sel.appendChild(opt); }
  renderCategoriesList();
  showToast('Category added!', 'success');
  document.getElementById('newCatEmoji').value = '';
  document.getElementById('newCatName').value  = '';
}

async function deleteCategory(idx) {
  if (!confirm('Remove this category?')) return;
  const cats = await fbGetCategories();
  cats.splice(idx, 1);
  await fbSaveCategories(cats);
  renderCategoriesList();
  showToast('Category removed');
}

// ===== SETTINGS =====
function loadSettingsForm() {
  const s   = cachedSettings;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
  set('set-storeName',   s.storeName);
  set('set-tagline',     s.tagline);
  set('set-amazonTag',   s.amazonTag);
  set('set-wishlinkUser',s.wishlinkUser);
  set('set-currency',    s.currency);
  set('set-disclosure',  s.disclosure);
}

async function saveSettings() {
  const settings = {
    storeName:    document.getElementById('set-storeName')?.value    || 'DealBuzz',
    tagline:      document.getElementById('set-tagline')?.value      || '',
    amazonTag:    document.getElementById('set-amazonTag')?.value    || '',
    wishlinkUser: document.getElementById('set-wishlinkUser')?.value || '',
    currency:     document.getElementById('set-currency')?.value     || '₹',
    disclosure:   document.getElementById('set-disclosure')?.value   || ''
  };
  try {
    await fbSaveSettings(settings);
    cachedSettings = settings;
    showMsg(document.getElementById('settingsSaveMsg'), '✅ Settings saved!', 'success');
    showToast('Settings saved!', 'success');
    setTimeout(() => { const m = document.getElementById('settingsSaveMsg'); if (m) m.textContent = ''; }, 3000);
  } catch(e) {
    showToast('Save failed: ' + e.message, 'error');
  }
}

// ===== EXPORT / IMPORT =====
async function exportData() {
  try {
    const [products, settings, categories] = await Promise.all([fbGetProducts(), fbGetSettings(), fbGetCategories()]);
    const data = { products, settings, categories, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'dealbuzz-backup.json'; a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported!', 'success');
  } catch(e) { showToast('Export failed', 'error'); }
}

function triggerImport() { document.getElementById('importFile')?.click(); }

async function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      const data = JSON.parse(e.target.result);
      showToast('Importing…');
      const batch = db.batch();
      if (data.products) {
        for (const p of data.products) {
          const { id, ...rest } = p;
          const ref = id ? db.collection('products').doc(id) : db.collection('products').doc();
          batch.set(ref, rest);
        }
      }
      await batch.commit();
      if (data.settings)   await fbSaveSettings(data.settings);
      if (data.categories) await fbSaveCategories(data.categories);
      renderManageTable();
      renderDashboard();
      showToast(`Imported ${data.products?.length || 0} products!`, 'success');
    } catch(err) { showToast('Import failed: ' + err.message, 'error'); }
  };
  reader.readAsText(file);
}

// ===== CLEAR DATA =====
async function clearAllData() {
  if (!confirm('This will DELETE ALL products and settings permanently. Are you sure?')) return;
  if (!confirm('Final confirmation — cannot be undone.')) return;
  try {
    const products = await fbGetProducts();
    const batch    = db.batch();
    products.forEach(p => batch.delete(db.collection('products').doc(p.id)));
    await batch.commit();
    await db.collection('settings').doc('main').delete();
    await db.collection('categories').doc('list').delete();
    renderManageTable();
    renderDashboard();
    showToast('All data cleared', 'error');
  } catch(e) { showToast('Clear failed: ' + e.message, 'error'); }
}

// ===== HELPERS =====
function showMsg(el, msg, type) {
  if (!el) return;
  el.textContent = msg;
  el.className   = 'save-message ' + type;
}

function showToast(msg, type) {
  type = type || '';
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.className   = `toast show ${type}`;
  setTimeout(() => { toast.className = 'toast'; }, 3000);
}
