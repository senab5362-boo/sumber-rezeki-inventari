/**
 * assets/js/app.js
 * Seluruh tampilan aplikasi (login, dashboard, produk, kategori, supplier,
 * barang masuk, barang keluar). Data diambil dari endpoint di folder api/.
 */
(() => {
  'use strict';

  /* ------------------------- Utilitas ------------------------- */

  const $ = (sel, root = document) => root.querySelector(sel);
  const app = $('#app');
  const state = { user: null };

  // Semua teks dari pengguna/database harus lewat esc() agar aman dari XSS
  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

  const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
  const angka = (n) => Number(n || 0).toLocaleString('id-ID');

  const today = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  const tglID = (s) => (s ? String(s).split('-').reverse().join('-') : '');

  function toast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${type} border-0`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
    $('#toasts').appendChild(el);
    const t = new bootstrap.Toast(el, { delay: 4000 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    t.show();
  }

  /** Menjalankan handler submit form dengan penanganan galat seragam. */
  function onSubmit(form, handler) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        await handler(Object.fromEntries(new FormData(form)));
      } catch (err) {
        toast(err.message, 'danger');
      } finally {
        btn.disabled = false;
      }
    });
  }

  const loadingHTML = '<div class="text-center text-muted py-5">Memuat...</div>';
  const emptyRow = (cols, text = 'Belum ada data.') =>
    `<tr><td colspan="${cols}" class="text-center text-muted py-4">${text}</td></tr>`;

  /* ------------------------- Sesi & login ------------------------- */

  async function loadSession() {
    const r = await Api.get('api/auth.php');
    Api.setCsrf(r.csrf);
    state.user = r.logged_in ? r.user : null;
    return r.logged_in;
  }

  function renderLogin(notice = '') {
    app.innerHTML = `
      <div class="login-wrap d-flex align-items-center justify-content-center p-3">
        <div class="card login-card">
          <div class="card-body p-4">
            <div class="text-center mb-4">
              <i class="bi bi-shop fs-1 text-success"></i>
              <h5 class="mb-0 mt-2">UB Sumber Rezeki</h5>
              <small class="text-muted">Pengelolaan Inventaris dan Stok</small>
            </div>
            ${notice ? `<div class="alert alert-warning py-2">${esc(notice)}</div>` : ''}
            <form id="f-login">
              <div class="mb-3">
                <label class="form-label">Username</label>
                <input name="username" class="form-control" autocomplete="username" required autofocus>
              </div>
              <div class="mb-3">
                <label class="form-label">Password</label>
                <input name="password" type="password" class="form-control" autocomplete="current-password" required>
              </div>
              <button class="btn btn-sr w-100" type="submit">Masuk</button>
            </form>
          </div>
        </div>
      </div>`;

    onSubmit($('#f-login'), async (data) => {
      const r = await Api.post('api/auth.php', {
        action: 'login',
        username: data.username,
        password: data.password,
      });
      Api.setCsrf(r.csrf);
      state.user = r.user;
      renderShell();
    });
  }

  async function logout() {
    try {
      await Api.post('api/auth.php', { action: 'logout' });
    } catch (e) { /* abaikan */ }
    await loadSession(); // ambil token CSRF baru untuk sesi baru
    location.hash = '';
    renderLogin();
  }

  /* ------------------------- Kerangka halaman ------------------------- */

  const MENU = [
    { key: 'dashboard', label: 'Dashboard', icon: 'speedometer2' },
    { key: 'produk', label: 'Produk', icon: 'box-seam' },
    { key: 'kategori', label: 'Kategori', icon: 'tags' },
    { key: 'supplier', label: 'Supplier', icon: 'truck' },
    { key: 'masuk', label: 'Barang Masuk', icon: 'box-arrow-in-down' },
    { key: 'keluar', label: 'Barang Keluar', icon: 'box-arrow-up' },
  ];

  function renderShell() {
    app.innerHTML = `
      <nav class="navbar navbar-expand-lg navbar-dark navbar-sr">
        <div class="container">
          <a class="navbar-brand" href="#dashboard"><i class="bi bi-shop me-2"></i>UB Sumber Rezeki</a>
          <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menu">
            <span class="navbar-toggler-icon"></span>
          </button>
          <div class="collapse navbar-collapse" id="menu">
            <ul class="navbar-nav me-auto gap-lg-1">
              ${MENU.map((m) => `
                <li class="nav-item">
                  <a class="nav-link" href="#${m.key}" data-view="${m.key}">
                    <i class="bi bi-${m.icon} me-1"></i>${m.label}
                  </a>
                </li>`).join('')}
            </ul>
            <span class="navbar-text text-white me-3">
              <i class="bi bi-person-circle me-1"></i>${esc(state.user.nama)}
            </span>
            <button class="btn btn-outline-light btn-sm" id="btn-logout">Keluar</button>
          </div>
        </div>
      </nav>
      <main id="main" class="container py-4"></main>`;

    $('#btn-logout').addEventListener('click', logout);
    $('#menu').addEventListener('click', (e) => {
      if (e.target.closest('[data-view]')) {
        bootstrap.Collapse.getOrCreateInstance($('#menu'), { toggle: false }).hide();
      }
    });

    navigate(currentViewFromHash());
  }

  function currentViewFromHash() {
    const key = location.hash.replace('#', '');
    return VIEWS[key] ? key : 'dashboard';
  }

  async function navigate(view) {
    if (!state.user || !$('#main')) return;
    document.querySelectorAll('[data-view]').forEach((a) =>
      a.classList.toggle('active', a.dataset.view === view));

    const main = $('#main');
    main.innerHTML = loadingHTML;
    try {
      await VIEWS[view](main);
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
    }
  }

  window.addEventListener('hashchange', () => navigate(currentViewFromHash()));

  /* ------------------------- Dashboard ------------------------- */

  function statCard(label, value, icon, cls = '') {
    return `
      <div class="col-6 col-lg-3">
        <div class="card stat-card h-100"><div class="card-body d-flex justify-content-between align-items-center">
          <div><div class="text-muted small">${label}</div><div class="stat-value ${cls}">${value}</div></div>
          <i class="bi bi-${icon} stat-icon"></i>
        </div></div>
      </div>`;
  }

  async function viewDashboard(main) {
    const d = await Api.get('api/dashboard.php');
    const r = d.ringkasan;
    const menipis = Number(r.stok_menipis);

    main.innerHTML = `
      <h4 class="mb-3">Dashboard</h4>
      <div class="row g-3 mb-4">
        ${statCard('Jenis Produk', angka(r.jenis_produk), 'box-seam')}
        ${statCard('Total Unit Stok', angka(r.total_unit), 'stack')}
        ${statCard('Nilai Stok', rupiah(r.nilai_stok), 'cash-coin')}
        ${statCard('Stok Menipis', angka(menipis), 'exclamation-triangle', menipis > 0 ? 'text-danger' : 'text-success')}
      </div>
      <div class="row g-3">
        <div class="col-lg-6">
          <div class="card h-100">
            <div class="card-header bg-white fw-semibold"><i class="bi bi-exclamation-triangle text-danger me-1"></i>Peringatan Stok Menipis</div>
            <ul class="list-group list-group-flush">
              ${d.menipis.length ? d.menipis.map((p) => `
                <li class="list-group-item d-flex justify-content-between align-items-center">
                  <span>${esc(p.nama_produk)}<small class="text-muted d-block">Minimum ${angka(p.stok_minimum)} ${esc(p.satuan)}</small></span>
                  <span class="badge bg-danger">${angka(p.stok)} ${esc(p.satuan)}</span>
                </li>`).join('')
                : '<li class="list-group-item text-muted">Semua stok aman.</li>'}
            </ul>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="card h-100">
            <div class="card-header bg-white fw-semibold"><i class="bi bi-clock-history me-1"></i>Aktivitas Terakhir</div>
            <ul class="list-group list-group-flush">
              ${d.aktivitas.length ? d.aktivitas.map((a) => `
                <li class="list-group-item d-flex justify-content-between align-items-center">
                  <span>
                    <span class="badge ${a.jenis === 'masuk' ? 'bg-success' : 'bg-warning text-dark'} me-1">${a.jenis === 'masuk' ? 'Masuk' : 'Keluar'}</span>
                    ${esc(a.nama_produk)}
                    <small class="text-muted d-block">${tglID(a.tanggal)} oleh ${esc(a.pencatat)}</small>
                  </span>
                  <strong>${a.jenis === 'masuk' ? '+' : '-'}${angka(a.jumlah)} ${esc(a.satuan)}</strong>
                </li>`).join('')
                : '<li class="list-group-item text-muted">Belum ada transaksi.</li>'}
            </ul>
          </div>
        </div>
      </div>`;
  }

  /* ------------------------- Produk ------------------------- */

  async function viewProducts(main) {
    const cats = (await Api.get('api/categories.php')).data;
    let items = [];
    let editing = null;

    main.innerHTML = `
      <h4 class="mb-3">Produk</h4>
      <div class="card mb-3"><div class="card-body">
        <h6 id="form-title" class="mb-3">Tambah Produk</h6>
        <form id="f-produk">
          <div class="row g-3">
            <div class="col-md-3"><label class="form-label">Kode</label>
              <input name="kode_produk" class="form-control" maxlength="20" required></div>
            <div class="col-md-5"><label class="form-label">Nama Produk</label>
              <input name="nama_produk" class="form-control" maxlength="100" required></div>
            <div class="col-md-4"><label class="form-label">Kategori</label>
              <select name="id_kategori" class="form-select" required>
                <option value="">- pilih -</option>
                ${cats.map((c) => `<option value="${c.id_kategori}">${esc(c.nama_kategori)}</option>`).join('')}
              </select></div>
            <div class="col-6 col-md-3"><label class="form-label">Satuan</label>
              <input name="satuan" class="form-control" maxlength="20" placeholder="kg, botol, dus" required></div>
            <div class="col-6 col-md-3"><label class="form-label">Harga Beli</label>
              <input name="harga_beli" type="number" min="0" class="form-control" required></div>
            <div class="col-6 col-md-3"><label class="form-label">Harga Jual</label>
              <input name="harga_jual" type="number" min="0" class="form-control" required></div>
            <div class="col-6 col-md-3"><label class="form-label">Stok Minimum</label>
              <input name="stok_minimum" type="number" min="0" value="5" class="form-control" required></div>
          </div>
          <div class="mt-3">
            <button class="btn btn-sr" type="submit">Simpan</button>
            <button class="btn btn-outline-secondary d-none" type="button" id="cancel">Batal</button>
            <small class="text-muted ms-2">Stok awal 0. Isi stok lewat menu Barang Masuk.</small>
          </div>
        </form>
      </div></div>

      <div class="card">
        <div class="card-body pb-2">
          <input id="q" type="search" class="form-control" placeholder="Cari nama, kode, atau kategori...">
        </div>
        <div class="table-responsive">
          <table class="table table-hover mb-0">
            <thead class="table-light"><tr>
              <th>Kode</th><th>Nama Produk</th><th>Kategori</th><th class="text-end">Harga Beli</th>
              <th class="text-end">Harga Jual</th><th class="text-center">Stok</th><th class="text-end">Aksi</th>
            </tr></thead>
            <tbody id="rows"></tbody>
          </table>
        </div>
      </div>`;

    const form = $('#f-produk');
    const rows = $('#rows');

    function resetForm() {
      editing = null;
      form.reset();
      form.stok_minimum.value = 5;
      $('#form-title').textContent = 'Tambah Produk';
      $('#cancel').classList.add('d-none');
    }

    function draw() {
      rows.innerHTML = items.length ? items.map((p) => {
        const low = Number(p.stok) <= Number(p.stok_minimum);
        return `<tr>
          <td>${esc(p.kode_produk)}</td>
          <td>${esc(p.nama_produk)}</td>
          <td>${esc(p.nama_kategori)}</td>
          <td class="text-end">${rupiah(p.harga_beli)}</td>
          <td class="text-end">${rupiah(p.harga_jual)}</td>
          <td class="text-center"><span class="badge ${low ? 'bg-danger' : 'bg-success'}">${angka(p.stok)} ${esc(p.satuan)}</span></td>
          <td class="text-end text-nowrap">
            <button class="btn btn-sm btn-outline-primary" data-act="edit" data-id="${p.id_produk}">Ubah</button>
            <button class="btn btn-sm btn-outline-danger" data-act="del" data-id="${p.id_produk}">Hapus</button>
          </td></tr>`;
      }).join('') : emptyRow(7, 'Produk tidak ditemukan.');
    }

    async function load() {
      const q = $('#q').value.trim();
      items = (await Api.get('api/products.php?q=' + encodeURIComponent(q))).data;
      draw();
    }

    onSubmit(form, async (data) => {
      const res = editing
        ? await Api.put('api/products.php', { ...data, id: editing })
        : await Api.post('api/products.php', data);
      toast(res.message);
      resetForm();
      await load();
    });

    $('#cancel').addEventListener('click', resetForm);

    let timer;
    $('#q').addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => load().catch((e) => toast(e.message, 'danger')), 300);
    });

    rows.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const p = items.find((x) => Number(x.id_produk) === id);

      if (btn.dataset.act === 'edit' && p) {
        editing = id;
        form.kode_produk.value = p.kode_produk;
        form.nama_produk.value = p.nama_produk;
        form.id_kategori.value = p.id_kategori;
        form.satuan.value = p.satuan;
        form.harga_beli.value = p.harga_beli;
        form.harga_jual.value = p.harga_jual;
        form.stok_minimum.value = p.stok_minimum;
        $('#form-title').textContent = 'Ubah Produk';
        $('#cancel').classList.remove('d-none');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      if (btn.dataset.act === 'del' && p && confirm(`Hapus produk "${p.nama_produk}"?`)) {
        try {
          toast((await Api.del('api/products.php?id=' + id)).message);
          if (editing === id) resetForm();
          await load();
        } catch (err) {
          toast(err.message, 'danger');
        }
      }
    });

    await load();
  }

  /* ------------------------- Kategori & Supplier (CRUD sederhana) ------------------------- */

  function simpleCrud(cfg) {
    return async (main) => {
      let items = [];
      let editing = null;

      main.innerHTML = `
        <h4 class="mb-3">${cfg.title}</h4>
        <div class="row g-3">
          <div class="col-md-4">
            <div class="card"><div class="card-body">
              <h6 id="form-title" class="mb-3">Tambah ${cfg.singular}</h6>
              <form id="f">
                ${cfg.fields.map((f) => `
                  <div class="mb-3">
                    <label class="form-label">${f.label}</label>
                    ${f.textarea
                      ? `<textarea name="${f.name}" class="form-control" rows="3" maxlength="${f.max}"></textarea>`
                      : `<input name="${f.name}" class="form-control" maxlength="${f.max}" ${f.required ? 'required' : ''}>`}
                  </div>`).join('')}
                <button class="btn btn-sr" type="submit">Simpan</button>
                <button class="btn btn-outline-secondary d-none" type="button" id="cancel">Batal</button>
              </form>
            </div></div>
          </div>
          <div class="col-md-8">
            <div class="card"><div class="table-responsive">
              <table class="table table-hover mb-0">
                <thead class="table-light"><tr>
                  ${cfg.columns.map((c) => `<th>${c.label}</th>`).join('')}<th class="text-end">Aksi</th>
                </tr></thead>
                <tbody id="rows"></tbody>
              </table>
            </div></div>
          </div>
        </div>`;

      const form = $('#f');
      const rows = $('#rows');

      function resetForm() {
        editing = null;
        form.reset();
        $('#form-title').textContent = `Tambah ${cfg.singular}`;
        $('#cancel').classList.add('d-none');
      }

      function draw() {
        rows.innerHTML = items.length ? items.map((it) => `
          <tr>
            ${cfg.columns.map((c) => `<td>${c.cell(it)}</td>`).join('')}
            <td class="text-end text-nowrap">
              <button class="btn btn-sm btn-outline-primary" data-act="edit" data-id="${it[cfg.idKey]}">Ubah</button>
              <button class="btn btn-sm btn-outline-danger" data-act="del" data-id="${it[cfg.idKey]}">Hapus</button>
            </td>
          </tr>`).join('') : emptyRow(cfg.columns.length + 1);
      }

      async function load() {
        items = (await Api.get(cfg.endpoint)).data;
        draw();
      }

      onSubmit(form, async (data) => {
        const res = editing
          ? await Api.put(cfg.endpoint, { ...data, id: editing })
          : await Api.post(cfg.endpoint, data);
        toast(res.message);
        resetForm();
        await load();
      });

      $('#cancel').addEventListener('click', resetForm);

      rows.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const it = items.find((x) => Number(x[cfg.idKey]) === id);
        if (!it) return;

        if (btn.dataset.act === 'edit') {
          editing = id;
          cfg.fields.forEach((f) => { form[f.name].value = it[f.name] ?? ''; });
          $('#form-title').textContent = `Ubah ${cfg.singular}`;
          $('#cancel').classList.remove('d-none');
        } else if (confirm(`Hapus ${cfg.singular.toLowerCase()} "${it[cfg.nameKey]}"?`)) {
          try {
            toast((await Api.del(`${cfg.endpoint}?id=${id}`)).message);
            if (editing === id) resetForm();
            await load();
          } catch (err) {
            toast(err.message, 'danger');
          }
        }
      });

      await load();
    };
  }

  const viewCategories = simpleCrud({
    title: 'Kategori',
    singular: 'Kategori',
    endpoint: 'api/categories.php',
    idKey: 'id_kategori',
    nameKey: 'nama_kategori',
    fields: [{ name: 'nama_kategori', label: 'Nama Kategori', max: 60, required: true }],
    columns: [
      { label: 'Nama Kategori', cell: (c) => esc(c.nama_kategori) },
      { label: 'Jumlah Produk', cell: (c) => `<span class="badge bg-secondary">${angka(c.jumlah_produk)}</span>` },
    ],
  });

  const viewSuppliers = simpleCrud({
    title: 'Supplier',
    singular: 'Supplier',
    endpoint: 'api/suppliers.php',
    idKey: 'id_supplier',
    nameKey: 'nama_supplier',
    fields: [
      { name: 'nama_supplier', label: 'Nama Supplier', max: 100, required: true },
      { name: 'telepon', label: 'Telepon', max: 20 },
      { name: 'alamat', label: 'Alamat', max: 500, textarea: true },
    ],
    columns: [
      { label: 'Nama Supplier', cell: (s) => esc(s.nama_supplier) },
      { label: 'Telepon', cell: (s) => esc(s.telepon) },
      { label: 'Alamat', cell: (s) => esc(s.alamat) },
    ],
  });

  /* ------------------------- Barang masuk & keluar ------------------------- */

  function stockPage(kind) {
    const isIn = kind === 'masuk';
    const endpoint = isIn ? 'api/stock_in.php' : 'api/stock_out.php';

    return async (main) => {
      let products = (await Api.get('api/products.php')).data;
      const suppliers = isIn ? (await Api.get('api/suppliers.php')).data : [];
      let items = [];

      main.innerHTML = `
        <h4 class="mb-3">Barang ${isIn ? 'Masuk' : 'Keluar'}</h4>
        <div class="card mb-3"><div class="card-body">
          <h6 class="mb-3">Catat Barang ${isIn ? 'Masuk' : 'Keluar'}</h6>
          <form id="f-stok">
            <div class="row g-3">
              <div class="col-md-${isIn ? 4 : 6}"><label class="form-label">Produk</label>
                <select name="id_produk" id="sel-produk" class="form-select" required></select></div>
              ${isIn ? `
              <div class="col-md-4"><label class="form-label">Supplier</label>
                <select name="id_supplier" class="form-select" required>
                  <option value="">- pilih -</option>
                  ${suppliers.map((s) => `<option value="${s.id_supplier}">${esc(s.nama_supplier)}</option>`).join('')}
                </select></div>` : ''}
              <div class="col-6 col-md-2"><label class="form-label">Jumlah</label>
                <input name="jumlah" type="number" min="1" class="form-control" required></div>
              <div class="col-6 col-md-2"><label class="form-label">Tanggal</label>
                <input name="tanggal" type="date" class="form-control" value="${today()}" required></div>
              <div class="col-12"><label class="form-label">Keterangan</label>
                <input name="keterangan" class="form-control" maxlength="150"
                  placeholder="${isIn ? 'Opsional' : 'Contoh: penjualan, barang rusak'}"></div>
            </div>
            <button class="btn btn-sr mt-3" type="submit">Simpan</button>
          </form>
        </div></div>

        <div class="card"><div class="table-responsive">
          <table class="table table-hover mb-0">
            <thead class="table-light"><tr>
              <th>Tanggal</th><th>Produk</th>${isIn ? '<th>Supplier</th>' : ''}
              <th class="text-end">Jumlah</th><th>Keterangan</th><th>Pencatat</th><th class="text-end">Aksi</th>
            </tr></thead>
            <tbody id="rows"></tbody>
          </table>
        </div></div>`;

      const form = $('#f-stok');
      const rows = $('#rows');
      const cols = isIn ? 7 : 6;

      function drawSelect() {
        $('#sel-produk').innerHTML = '<option value="">- pilih -</option>' + products.map((p) =>
          `<option value="${p.id_produk}">${esc(p.kode_produk)} - ${esc(p.nama_produk)} (stok: ${angka(p.stok)} ${esc(p.satuan)})</option>`
        ).join('');
      }

      function draw() {
        rows.innerHTML = items.length ? items.map((t) => `
          <tr>
            <td>${tglID(t.tanggal)}</td>
            <td>${esc(t.nama_produk)}<small class="text-muted d-block">${esc(t.kode_produk)}</small></td>
            ${isIn ? `<td>${esc(t.nama_supplier)}</td>` : ''}
            <td class="text-end">${isIn ? '+' : '-'}${angka(t.jumlah)} ${esc(t.satuan)}</td>
            <td>${esc(t.keterangan)}</td>
            <td>${esc(t.pencatat)}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-danger" data-id="${t.id}">Hapus</button>
            </td>
          </tr>`).join('') : emptyRow(cols, 'Belum ada transaksi.');
      }

      async function load() {
        // Produk dimuat ulang agar sisa stok pada pilihan selalu terbaru
        const [tx, pr] = await Promise.all([Api.get(endpoint), Api.get('api/products.php')]);
        items = tx.data;
        products = pr.data;
        const keep = $('#sel-produk').value;
        drawSelect();
        $('#sel-produk').value = keep;
        draw();
      }

      onSubmit(form, async (data) => {
        toast((await Api.post(endpoint, data)).message);
        form.jumlah.value = '';
        form.keterangan.value = '';
        await load();
      });

      rows.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-id]');
        if (!btn || !confirm('Hapus transaksi ini? Stok akan dikoreksi otomatis.')) return;
        try {
          toast((await Api.del(`${endpoint}?id=${btn.dataset.id}`)).message);
          await load();
        } catch (err) {
          toast(err.message, 'danger');
        }
      });

      drawSelect();
      await load();
    };
  }

  /* ------------------------- Daftar halaman & mulai ------------------------- */

  const VIEWS = {
    dashboard: viewDashboard,
    produk: viewProducts,
    kategori: viewCategories,
    supplier: viewSuppliers,
    masuk: stockPage('masuk'),
    keluar: stockPage('keluar'),
  };

  Api.setUnauthorizedHandler(() => {
    state.user = null;
    loadSession().finally(() => renderLogin('Sesi berakhir. Silakan masuk kembali.'));
  });

  (async function init() {
    app.innerHTML = loadingHTML;
    try {
      if (await loadSession()) renderShell();
      else renderLogin();
    } catch (err) {
      app.innerHTML = `<div class="container py-5"><div class="alert alert-danger">${esc(err.message)}</div></div>`;
    }
  })();
})();
