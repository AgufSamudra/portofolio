import { useEffect, useRef, useState, type FormEvent } from "react"

type RequestField = {
  name: string
  location: string
  required: boolean
  initial: string
  file?: boolean
}

export type RequestContent = {
  type: string
  example: string
  required?: boolean
  fields?: RequestField[]
}

const inputStyle = "w-full min-w-0 rounded-lg border border-white/15 bg-[#0d111a] px-3 py-2 text-sm text-white disabled:opacity-60"

export function OpenApiRequestRunner({ host, token, method, path, fields, content }: {
  host: string
  token: string
  method: string
  path: string
  fields: RequestField[]
  content: RequestContent[]
}) {
  const [media, setMedia] = useState(content[0]?.type ?? "")
  const [status, setStatus] = useState("")
  const [responseBody, setResponseBody] = useState("")
  const [error, setError] = useState("")
  const [sending, setSending] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const selected = content.find((entry) => entry.type === media)

  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!host || active.current) return
    const values = new FormData(event.currentTarget)
    setStatus("")
    setError("")
    setResponseBody("")
    const controller = new AbortController()
    active.current = controller
    setSending(true)
    try {
      const headers = new Headers()
      const query = new URLSearchParams()
      const pathValues = new Map<string, string>()
      for (const [index, field] of fields.entries()) {
        const value = String(values.get(`parameter-${index}`) ?? "")
        if (!value) continue
        if (field.location === "path") pathValues.set(field.name, encodeURIComponent(value))
        if (field.location === "query") query.append(field.name, value)
        if (field.location === "header") headers.set(field.name, value)
      }
      if (token.trim()) headers.set("Authorization", `Bearer ${token.trim().replace(/^Bearer\s+/i, "")}`)
      if (!path.startsWith("/") || /[?#\\\\]/.test(path)) throw new Error("Path endpoint tidak valid.")
      const resolvedPath = path.replace(/\{([^{}]+)\}/g, (_, name: string) => {
        const value = pathValues.get(name)
        if (!value) throw new Error(`Isi parameter path ${name}.`)
        return value
      })
      const url = new URL(host + resolvedPath)
      if (url.origin !== new URL(host).origin || !url.pathname.startsWith(new URL(host + "/").pathname)) {
        throw new Error("Path endpoint berada di luar host yang dikunci.")
      }
      url.search = query.toString()
      let body: BodyInit | undefined
      if (selected?.fields) {
        const form = new FormData()
        const encoded = new URLSearchParams()
        for (const [index, field] of selected.fields.entries()) {
          const value = values.get(`body-${index}`)
          if (typeof value === "string" && value) {
            form.append(field.name, value)
            encoded.append(field.name, value)
          } else if (value instanceof File && value.name) {
            form.append(field.name, value)
          }
        }
        body = media === "application/x-www-form-urlencoded" ? encoded : form
      } else if (selected) {
        const text = String(values.get("payload") ?? "")
        if (text) {
          if (/(?:\/|\+)json(?:;|$)/i.test(media)) JSON.parse(text)
          headers.set("Content-Type", media)
          body = text
        }
      }
      const response = await fetch(url, {
        method: method.toUpperCase(),
        headers,
        body,
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
      })
      setStatus(`${response.status} ${response.statusText}`.trim())
      const text = await response.text()
      try {
        setResponseBody(JSON.stringify(JSON.parse(text), null, 2))
      } catch {
        setResponseBody(text)
      }
    } catch (cause) {
      if (controller.signal.aborted) return
      setError(cause instanceof TypeError
        ? "Request gagal. Periksa koneksi, pengaturan CORS server, dan apakah endpoint mengalihkan request."
        : cause instanceof Error ? cause.message : "Request gagal.")
    } finally {
      active.current = null
      if (!controller.signal.aborted) setSending(false)
    }
  }

  return (
    <details className="rounded-xl border border-cyan-200/20 bg-cyan-200/5 p-4">
      <summary className="cursor-pointer font-semibold text-cyan-200">Jalankan endpoint</summary>
      <form className="mt-4 space-y-4" onSubmit={run}>
        <fieldset disabled={!host || sending} className="min-w-0 space-y-4">
          {fields.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field, index) => (
                <label className="min-w-0 space-y-1 text-sm text-zinc-200" key={`${field.location} ${field.name}`}>
                  <span className="block break-all">{field.name} <span className="text-xs text-zinc-400">({field.location})</span>{field.required && <span className="text-amber-200"> *</span>}</span>
                  <input className={inputStyle} name={`parameter-${index}`} required={field.required} defaultValue={field.initial} />
                </label>
              ))}
            </div>
          )}
          {selected && (
            <div className="space-y-3">
              {content.length > 1 && (
                <label className="block space-y-1 text-sm text-zinc-200">
                  <span>Tipe konten</span>
                  <select className={inputStyle} value={media} onChange={(event) => setMedia(event.target.value)}>
                    {content.map(({ type }) => <option key={type}>{type}</option>)}
                  </select>
                </label>
              )}
              {selected.fields ? (
                <div className="grid gap-3 sm:grid-cols-2" key={media}>
                  {selected.fields.map((field, index) => (
                    <label className="min-w-0 space-y-1 text-sm text-zinc-200" key={field.name}>
                      <span className="block break-all">{field.name}{field.required && <span className="text-amber-200"> *</span>}</span>
                      <input className={inputStyle} name={`body-${index}`} type={field.file ? "file" : "text"} required={field.required} defaultValue={field.file ? undefined : field.initial} />
                    </label>
                  ))}
                </div>
              ) : (
                <label className="block space-y-1 text-sm text-zinc-200">
                  <span>Request body · {media}</span>
                  <textarea key={media} className={inputStyle + " font-mono"} rows={5} name="payload" required={selected.required} defaultValue={selected.example} />
                </label>
              )}
            </div>
          )}
          <button className="rounded-lg bg-cyan-200 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50" type="submit">{sending ? "Mengirim…" : "Kirim request"}</button>
        </fieldset>
        {!host && <p className="text-sm text-zinc-400">Isi dan kunci host API untuk mengirim request.</p>}
        {error && <p className="break-words text-sm text-red-300" role="alert">{error}</p>}
        {status && <div role="status"><p className="font-mono text-sm text-cyan-200">HTTP {status}</p>
          {responseBody && <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-black/30 p-3 text-xs text-zinc-200">{responseBody}</pre>}
        </div>}
      </form>
    </details>
  )
}
