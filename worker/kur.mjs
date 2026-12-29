// Bildirim sunucusunu Cloudflare'e kurar ve adresini bildirim-ayari.json dosyasına yazar.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const here = import.meta.dirname
const out = join(tmpdir(), `bir-yudum-kurulum-${process.pid}.json`)
const settings = join(here, '..', 'bildirim-ayari.json')

console.log('\nCloudflare kurulumu başlıyor. İlk seferde tarayıcıda giriş sayfası açılır, izin ver.\n')
const run = spawnSync('npx --yes wrangler@4 deploy', {
  cwd: here,
  shell: true,
  stdio: 'inherit',
  env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: out },
})
const log = existsSync(out) ? readFileSync(out, 'utf8') : ''
rmSync(out, { force: true })
if (run.status !== 0) {
  console.error('\nKurulum tamamlanmadı. Yukarıdaki hatayı Claude ile paylaşabilirsin.')
  process.exit(1)
}

const url = /https:\/\/[a-z0-9.-]+\.workers\.dev/.exec(log)?.[0]
if (!url) {
  console.error('\nSunucu kuruldu ama adresi okunamadı. Yukarıda yazan https://...workers.dev adresini')
  console.error('bildirim-ayari.json dosyasındaki "sunucu" alanına tırnakların içine yaz.')
  process.exit(1)
}
writeFileSync(settings, JSON.stringify({ sunucu: url }) + '\n')
console.log(`\nAdres kaydedildi: ${url}`)

// Yeni adresin açılması ilk seferde birkaç dakika sürebilir.
for (let i = 0; i < 12; i++) {
  try {
    const res = await fetch(url + '/anahtar', { signal: AbortSignal.timeout(8000) })
    if (res.ok && (await res.json()).anahtar) {
      console.log('Sunucu çalışıyor. Şimdi uygulamayı GitHub’a gönder (README, 2. bölüm).')
      process.exit(0)
    }
  } catch {
    /* henüz hazır değil */
  }
  await new Promise((r) => setTimeout(r, 5000))
}
console.log(`Sunucu henüz yanıt vermedi. Birkaç dakika sonra şu adresi tarayıcıda aç: ${url}/anahtar`)
console.log('Ekranda "anahtar" yazısını görüyorsan sorun yok.')
