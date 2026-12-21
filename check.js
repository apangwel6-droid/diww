// Pemeriksaan otomatis untuk index.html DIWW Market.
// Dijalankan oleh GitHub Actions setiap ada perubahan.
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const ok = [];
const fails = [];
const check = (cond, msg) => (cond ? ok : fails).push(msg);

if (!fs.existsSync(file)) {
  console.log('GAGAL: file index.html tidak ditemukan');
  process.exit(1);
}

const html = fs.readFileSync(file, 'utf8');
check(fs.statSync(file).size < 16 * 1024 * 1024, 'ukuran file di bawah 16 MB');
check((html.match(/<style>/g) || []).length === 1 && (html.match(/<\/style>/g) || []).length === 1, 'tag <style> seimbang');

const m = html.match(/<script>\n([\s\S]*?)<\/script>/);
const js = m ? m[1] : '';
check(js.length > 0, 'skrip utama ditemukan');

try {
  new Function(js);
  check(true, 'sintaks JavaScript valid');
} catch (e) {
  check(false, 'sintaks JavaScript: ' + e.message);
}

// Setiap elemen yang dipanggil dari skrip harus ada di halaman
const used = new Set();
for (const r of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) used.add(r[1]);
for (const r of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) used.add(r[1]);
for (const r of js.matchAll(/(?:openModal|closeModal)\('([A-Za-z0-9_-]+)'\)/g)) used.add(r[1]);
for (const id of used) {
  // elemen bisa juga dibuat di dalam template skrip, jadi cari di halaman dan di skrip
  const found = html.includes('id="' + id + '"') || html.includes('id=\\"' + id + '\\"') || js.includes("id = '" + id + "'");
  check(found, 'elemen #' + id + ' tersedia');
}

// Tidak boleh memakai dialog bawaan browser
check(!/(^|[^A-Za-z_$.])(confirm|alert|prompt)\(/m.test(js), 'tidak memakai dialog bawaan browser');

// Tidak boleh ada kunci rahasia di halaman
check(!/service_role|sb_secret/i.test(html), 'tidak ada kunci rahasia di halaman');

const url = (js.match(/const SB_URL = '([^']+)'/) || [])[1];
check(!!url && url.startsWith('https://') && url.endsWith('.supabase.co'), 'alamat Supabase benar');
const key = (js.match(/const SB_KEY = '([^']+)'/) || [])[1];
check(!!key && key.startsWith('sb_publishable_'), 'kunci yang dipakai adalah publishable');

check(/src="(video\.mp4|data:video\/mp4)/.test(html), 'video tersedia');

console.log(ok.length + ' pemeriksaan lolos');
if (fails.length) {
  console.log('GAGAL:');
  fails.forEach(f => console.log(' - ' + f));
  process.exit(1);
}
console.log('Semua pemeriksaan lolos.');
