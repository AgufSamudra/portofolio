import { useRef, useState } from "react"
import { FileCode, Upload } from "lucide-react"

type ApiObject = Record<string, unknown>

const methods = ["get", "post", "put", "patch", "delete", "head", "options", "trace", "query"]

const methodStyles: Record<string, string> = {
  get: "bg-blue-400/15 text-blue-200",
  post: "bg-emerald-400/15 text-emerald-200",
  put: "bg-amber-400/15 text-amber-200",
  patch: "bg-violet-400/15 text-violet-200",
  delete: "bg-red-400/15 text-red-200",
}

const panel = "rounded-xl border border-white/10 bg-[#0d111a]"

function asObject(value: unknown): ApiObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as ApiObject : {}
}

function asText(value: unknown) {
  return typeof value === "string" ? value : ""
}

function resolveReference(document: ApiObject, value: unknown) {
  const visited = new Set<string>()
  let current = asObject(value)

  while (typeof current.$ref === "string" && current.$ref.startsWith("#/")) {
    const reference = current.$ref
    if (visited.has(reference)) break
    visited.add(reference)

    const target = decodePointer(reference)?.reduce<unknown>((node, segment) => {
      if (Array.isArray(node)) return Object.hasOwn(node, segment) ? node[Number(segment)] : undefined
      const object = asObject(node)
      return Object.hasOwn(object, segment) ? object[segment] : undefined
    }, document)

    if (!target || typeof target !== "object") break
    current = asObject(target)
  }

  return current
}

function decodePointer(reference: string) {
  try {
    return decodeURIComponent(reference.slice(2)).split("/").map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
  } catch {
    return undefined
  }
}

function formatDetails(value: unknown) {
  const ancestors: object[] = []
  return JSON.stringify(value, function (this: object, _key, item: unknown) {
    if (!item || typeof item !== "object") return item
    while (ancestors.length && ancestors.at(-1) !== this) ancestors.pop()
    if (ancestors.includes(item)) return "[Referensi melingkar]"
    ancestors.push(item)
    return item
  }, 2)
}

function Description({ value }: { value: unknown }) {
  const description = asText(value)
  return description && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-400">{description}</p>
}

function DetailsBlock({ value }: { value: unknown }) {
  return (
    <pre className="mt-2 overflow-auto rounded-lg bg-black/30 p-3 text-xs leading-6 text-zinc-300">
      {formatDetails(value)}
    </pre>
  )
}

function Operation({ method, path, operation, sharedParameters, document }: {
  method: string
  path: string
  operation: ApiObject
  sharedParameters: unknown
  document: ApiObject
}) {
  const parameters = new Map<string, ApiObject>()
  for (const entries of [sharedParameters, operation.parameters]) {
    if (!Array.isArray(entries)) continue
    for (const entry of entries) {
      const parameter = resolveReference(document, entry)
      const key = asText(parameter.$ref) || JSON.stringify([parameter.in, parameter.name])
      parameters.set(key, parameter)
    }
  }
  const requestBody = resolveReference(document, operation.requestBody)
  const responses = Object.entries(asObject(operation.responses))

  return (
    <details className={panel}>
      <summary className="cursor-pointer px-4 py-3 text-zinc-400">
        <span className={`mx-2 inline-block min-w-16 rounded px-2 py-1 text-center text-xs font-semibold uppercase ${methodStyles[method] ?? "bg-white/10 text-zinc-200"}`}>{method}</span>
        <code className="break-all text-sm text-white">{path}</code>
        {operation.deprecated === true && <span className="ml-3 text-xs text-amber-200">Deprecated</span>}
        <span className="ml-3 text-sm">{asText(operation.summary)}</span>
      </summary>
      <div className="space-y-5 border-t border-white/10 p-4">
        <Description value={operation.description} />
        {parameters.size > 0 && (
          <section>
            <h3 className="font-semibold text-white">Parameter</h3>
            {[...parameters].map(([key, parameter]) => (
              <details className="mt-2 text-sm text-zinc-300" key={key}>
                <summary className="cursor-pointer break-words">
                  <code>{asText(parameter.name) || asText(parameter.$ref)}</code>
                  {parameter.in ? <span className="ml-2 text-zinc-400">{asText(parameter.in)}</span> : null}
                  {parameter.required === true && <span className="ml-2 text-amber-200">Wajib</span>}
                </summary>
                <Description value={parameter.description} />
                <DetailsBlock value={parameter} />
              </details>
            ))}
          </section>
        )}
        {Object.keys(requestBody).length > 0 && (
          <section>
            <h3 className="font-semibold text-white">Request body</h3>
            <Description value={requestBody.description} />
            <DetailsBlock value={requestBody} />
          </section>
        )}
        {responses.length > 0 && (
          <section>
            <h3 className="font-semibold text-white">Respons</h3>
            {responses.map(([status, response]) => {
              const details = resolveReference(document, response)
              return (
                <details className="mt-2 text-sm text-zinc-300" key={status}>
                  <summary className="cursor-pointer break-words"><code className="mr-2 text-cyan-200">{status}</code>{asText(details.description) || asText(details.$ref)}</summary>
                  <DetailsBlock value={details} />
                </details>
              )
            })}
          </section>
        )}
      </div>
    </details>
  )
}

export function OpenApiViewerPage() {
  const [loaded, setLoaded] = useState<{ id: number; name: string; document: ApiObject }>()
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const uploadId = useRef(0)

  async function openFile(file: File) {
    const id = ++uploadId.current
    setError("")
    try {
      const { parse } = await import("yaml")
      const document = asObject(parse(await file.text()))
      const version = asText(document.openapi)
      const info = asObject(document.info)
      if ((!/^3\.\d+\.\d+(?:[-+].+)?$/.test(version) && document.swagger !== "2.0") || !asText(info.title) || !asText(info.version)) {
        throw new Error("File harus berisi spesifikasi OpenAPI 3.x atau Swagger 2.0 dengan judul dan versi API.")
      }
      if (id !== uploadId.current) return
      setLoaded({ id, name: file.name, document })
      setQuery("")
    } catch (cause) {
      if (id !== uploadId.current) return
      setError(`${file.name} gagal dibuka. ${cause instanceof Error ? cause.message : "Periksa format file."}`)
    }
  }

  const document = loaded?.document ?? {}
  const info = asObject(document.info)
  const endpoints = Object.entries(asObject(document.paths)).flatMap(([path, value]) => {
    const pathItem = resolveReference(document, value)
    return methods.flatMap((method) => {
      const operation = asObject(pathItem[method])
      return Object.keys(operation).length ? [{ method, path, operation, sharedParameters: pathItem.parameters }] : []
    })
  })
  const matches = endpoints.filter(({ method, path, operation }) =>
    `${method} ${path} ${asText(operation.summary)} ${asText(operation.operationId)}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const servers = Array.isArray(document.servers) ? document.servers : []
  const schemas = Object.entries(asObject(asObject(document.components).schemas ?? document.definitions))

  return (
    <section className="mx-auto w-full max-w-5xl px-5 py-16 md:py-24">
      <p className="mb-3 text-sm font-medium text-cyan-200">Mini App</p>
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">OpenAPI Viewer</h1>
      <p className="mt-3 text-zinc-400">Buka spesifikasi API untuk melihat endpoint, parameter, respons, dan skema.</p>

      <div className={`mt-8 p-5 ${panel}`}>
        <label className="flex items-center gap-2 font-medium text-white" htmlFor="openapi-file">
          <Upload className="size-4 text-cyan-200" aria-hidden="true" />
          Buka file OpenAPI
        </label>
        <input
          className="mt-3 block w-full text-sm text-zinc-300 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-cyan-200 file:px-3 file:py-2 file:font-semibold file:text-slate-950"
          type="file"
          id="openapi-file"
          accept=".yaml,.yml,.json"
          aria-describedby="openapi-file-help"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) void openFile(file)
            event.currentTarget.value = ""
          }}
        />
        <p className="mt-2 text-sm text-zinc-400" id="openapi-file-help">Format YAML, YML, atau JSON. File diproses di browser.</p>
        {error && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-red-300" role="alert">{error}</p>}
      </div>

      {loaded && (
        <div className="mt-8 space-y-8" key={loaded.id}>
          <div className={`p-5 ${panel}`}>
            <p className="flex items-center gap-2 break-all text-sm text-zinc-400"><FileCode className="size-4 shrink-0" aria-hidden="true" />{loaded.name}</p>
            <h2 className="mt-3 break-words text-2xl font-semibold text-white">{asText(info.title)}</h2>
            <p className="mt-2 text-sm text-cyan-200">Versi API {asText(info.version)} · {document.openapi ? `OpenAPI ${asText(document.openapi)}` : "Swagger 2.0"}</p>
            <Description value={info.description} />
            {servers.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm text-zinc-300" aria-label="Server">
                {servers.map((server, index) => (
                  <li key={index} className="break-all"><code>{asText(asObject(server).url)}</code></li>
                ))}
              </ul>
            )}
          </div>

          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-white">Endpoint <span className="ml-1 text-sm text-zinc-400">({matches.length})</span></h2>
              {endpoints.length > 0 && (
                <input
                  type="search"
                  aria-label="Cari endpoint"
                  placeholder="Cari method, path, atau nama"
                  className="w-full rounded-lg border border-white/15 bg-[#0d111a] px-3 py-2 text-sm text-white sm:w-72"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              )}
            </div>
            <div className="space-y-2">
              {matches.map((endpoint) => <Operation key={`${endpoint.method} ${endpoint.path}`} {...endpoint} document={document} />)}
              {matches.length === 0 && <p className="text-sm text-zinc-400">{endpoints.length ? "Tidak ada endpoint yang cocok." : "Spesifikasi ini belum memiliki endpoint."}</p>}
            </div>
          </section>

          {schemas.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-semibold text-white">Skema</h2>
              <div className="space-y-2">
                {schemas.map(([name, schema]) => (
                  <details key={name} className={`p-4 ${panel}`}>
                    <summary className="cursor-pointer break-words font-mono text-sm text-white">{name}</summary>
                    <DetailsBlock value={schema} />
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </section>
  )
}
