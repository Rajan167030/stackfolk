import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  createApplication,
  getEventSummary,
  getRecentBuilders,
  subscribeNewsletter,
} from './store.js'

const PORT = Number(process.env.PORT) || 5000
const MAX_BODY_BYTES = 64 * 1024

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []

    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request payload too large.'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('Invalid JSON request body.'), { status: 400 }))
      }
    })

    req.on('error', (err) => reject(err))
  })
}

export function createApiServer() {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      })
      res.end()
      return
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const pathname = url.pathname

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        const summary = await getEventSummary()
        sendJson(res, 200, {
          ok: true,
          service: 'stackfolk-zerohack-api',
          timestamp: new Date().toISOString(),
          registeredCount: summary.registeredCount,
          seatsRemaining: summary.seatsRemaining,
        })
        return
      }

      if (req.method === 'GET' && pathname === '/api/event') {
        const summary = await getEventSummary()
        sendJson(res, 200, summary)
        return
      }

      if (req.method === 'GET' && pathname === '/api/applications') {
        const limitParam = Number(url.searchParams.get('limit'))
        const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 25) : 8
        const builders = await getRecentBuilders(limit)
        sendJson(res, 200, builders)
        return
      }

      if (req.method === 'POST' && pathname === '/api/applications') {
        const body = await readJsonBody(req)
        const result = await createApplication(body)
        if (result.error) {
          sendJson(res, result.error.status, { error: result.error.message })
          return
        }
        sendJson(res, 201, {
          message: 'Application confirmed for ZeroHack #1.',
          application: result.data,
        })
        return
      }

      if (req.method === 'POST' && pathname === '/api/newsletter') {
        const body = await readJsonBody(req)
        const result = await subscribeNewsletter(body)
        if (result.error) {
          sendJson(res, result.error.status, { error: result.error.message })
          return
        }
        sendJson(res, 201, {
          message: 'Subscribed to StackFolk signal updates.',
          subscription: result.data,
        })
        return
      }

      sendJson(res, 404, { error: `Route not found: ${req.method} ${pathname}` })
    } catch (err) {
      const status = err?.status || 500
      sendJson(res, status, { error: err?.message || 'Internal server error.' })
    }
  })
}

const isMain =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) {
  const server = createApiServer()
  server.listen(PORT, () => {
    console.log(`[stackfolk-api] listening on http://localhost:${PORT}`)
  })
}
