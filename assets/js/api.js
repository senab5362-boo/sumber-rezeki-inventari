/**
 * assets/js/api.js
 * Pembungkus fetch untuk memanggil endpoint di folder api/.
 * Token CSRF dikirim otomatis pada setiap permintaan yang mengubah data.
 */
const Api = (() => {
  let csrf = '';
  let onUnauthorized = () => {};

  async function request(url, method = 'GET', data) {
    const opts = {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    };

    if (method !== 'GET') {
      opts.headers['Content-Type'] = 'application/json';
      opts.headers['X-CSRF-Token'] = csrf;
      if (data !== undefined) opts.body = JSON.stringify(data);
    }

    let res;
    try {
      res = await fetch(url, opts);
    } catch (e) {
      throw new Error('Tidak dapat menghubungi server. Pastikan Apache dan MySQL berjalan.');
    }

    let json = null;
    try {
      json = await res.json();
    } catch (e) {
      /* respons bukan JSON */
    }

    if (!res.ok || !json || json.ok === false) {
      if (res.status === 401 && url.indexOf('auth.php') === -1) onUnauthorized();
      const err = new Error((json && json.message) || 'Terjadi kesalahan pada server.');
      err.status = res.status;
      throw err;
    }
    return json;
  }

  return {
    setCsrf: (t) => { csrf = t; },
    setUnauthorizedHandler: (fn) => { onUnauthorized = fn; },
    get: (url) => request(url, 'GET'),
    post: (url, data) => request(url, 'POST', data),
    put: (url, data) => request(url, 'PUT', data),
    del: (url) => request(url, 'DELETE'),
  };
})();
