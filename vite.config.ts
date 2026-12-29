import { createHash } from 'node:crypto'
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = import.meta.dirname

/** Kökteki messages.json dosyasını hem geliştirmede hem yayında sunar. */
function messagesFile(): Plugin {
  const source = resolve(root, 'messages.json')
  return {
    name: 'messages-file',
    configureServer(server) {
      server.middlewares.use('/messages.json', (req, res, next) => {
        // "?import" ile gelen istek koddaki import'tur; onu Vite modüle çevirir.
        if (req.originalUrl?.includes('?')) return next()
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(readFileSync(source))
      })
    },
    writeBundle(options) {
      copyFileSync(source, join(options.dir!, 'messages.json'))
    },
  }
}

/** Derleme bitince çıkan bütün dosyaları önbelleğe alan sw.js dosyasını yazar. */
function serviceWorker(): Plugin {
  let outDir = ''
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
        .filter((f) => f !== 'sw.js' && f !== 'messages.json')
        .sort()
      const template = readFileSync(resolve(root, 'src/sw.template.js'), 'utf8')
      const hash = createHash('sha256').update(template)
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)))
      writeFileSync(
        join(outDir, 'sw.js'),
        template
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(files)),
      )
    },
  }
}

export default defineConfig({
  // Göreli yollar: uygulama hangi depo adı altında yayınlanırsa yayınlansın çalışır.
  base: './',
  // Tasarım klasöründeki HTML dosyaları taranmasın.
  optimizeDeps: { entries: ['index.html'] },
  build: { target: 'safari15' },
  plugins: [react(), messagesFile(), serviceWorker()],
})
