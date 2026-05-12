import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { createServer } from 'node:http'

const PORT = Number(process.env.PORT) || 8080
const DIST_DIR = join(process.cwd(), 'dist')
const INDEX_FILE = join(DIST_DIR, 'index.html')

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

function resolvePathname(url = '/') {
  const pathname = decodeURIComponent(url.split('?')[0] || '/')
  const normalizedPath = normalize(pathname)
    .replace(/^(\.\.[/\\])+/, '')
    .replace(/^[/\\]+/, '')
  const resolvedPath = join(DIST_DIR, normalizedPath)

  if (existsSync(resolvedPath) && statSync(resolvedPath).isFile()) {
    return { filePath: resolvedPath, statusCode: 200 }
  }

  if (extname(normalizedPath)) {
    return { filePath: null, statusCode: 404 }
  }

  return { filePath: INDEX_FILE, statusCode: 200 }
}

const server = createServer((request, response) => {
  const { filePath, statusCode } = resolvePathname(request.url)
  if (!filePath) {
    response.writeHead(statusCode, {
      'Content-Type': 'text/plain; charset=utf-8',
    })
    response.end('Not found')
    return
  }

  const extension = extname(filePath)
  const contentType = MIME_TYPES[extension] || 'application/octet-stream'

  response.writeHead(statusCode, {
    'Content-Type': contentType,
    'Cache-Control':
      filePath === INDEX_FILE ? 'no-cache' : 'public, max-age=31536000, immutable',
  })

  createReadStream(filePath).pipe(response)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Manual Trade Sim listening on ${PORT}`)
})
