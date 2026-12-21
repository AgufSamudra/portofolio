import { useRef, useState } from "react"
import { FileCode, LockKeyhole, Pencil, Trash2, Upload } from "lucide-react"

import { OpenApiRequestRunner, type RequestContent } from "./OpenApiRequestRunner"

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

function sampleSchema(document: ApiObject, value: unknown, direction: "request" | "response", ancestors: ApiObject[] = []): unknown {
  const schema = resolveReference(document, value)
  if (schema[direction === "request" ? "readOnly" : "writeOnly"] === true || schema.$ref || ancestors.includes(schema) || ancestors.length >= 12) return undefined

  for (const key of ["example", "const", "default"]) {
    if (Object.hasOwn(schema, key)) return schema[key]
  }
  for (const values of [schema.examples, schema.enum]) {
    if (Array.isArray(values) && values.length) return values[0]
  }

  const next = [...ancestors, schema]
  const alternatives = [schema.oneOf, schema.anyOf].find(Array.isArray)
  const parts = [...(Array.isArray(schema.allOf) ? schema.allOf : []), ...(alternatives?.slice(0, 1) ?? [])]
  const samples = parts.map((part) => sampleSchema(document, part, direction, next))
  const properties = Object.entries(asObject(schema.properties))
  const type = Array.isArray(schema.type) ? schema.type.find((entry) => entry !== "null") : schema.type

  if (type === "object" || schema.properties || samples.some((sample) => Object.keys(asObject(sample)).length)) {
    return Object.assign(
      Object.create(null),
      ...samples.map(asObject),
      Object.fromEntries(properties.map(([name, property]) => [name, sampleSchema(document, property, direction, next)])),
    )
  }
  if (type === "array" || schema.items) {
    const item = sampleSchema(document, schema.items, direction, next)
    return item === undefined || schema.maxItems === 0 ? [] : [item]
  }
  if (type === "integer" || type === "number") return typeof schema.minimum === "number" ? schema.minimum : 0
  if (type === "boolean") return true
  if (type === "null") return null
  if (type === "string") return schema.format === "binary" ? "(binary)" : "string"
  return samples.find((sample) => sample !== undefined)
}

const fieldConstraints = [
  ["default", "Default"],
  ["minimum", "Min"],
  ["maximum", "Maks"],
  ["exclusiveMinimum", "Batas bawah eksklusif"],
  ["exclusiveMaximum", "Batas atas eksklusif"],
  ["minLength", "Panjang min"],
  ["maxLength", "Panjang maks"],
  ["minItems", "Item min"],
  ["maxItems", "Item maks"],
  ["multipleOf", "Kelipatan"],
  ["pattern", "Pola"],
  ["enum", "Pilihan"],
  ["const", "Nilai tetap"],
] as const

function formatFieldValue(value: unknown) {
  return typeof value === "string" && value ? value : formatDetails(value)
}

function FieldRow({ name, definition, schema, required, example, document }: {
  name: string
  definition: ApiObject
  schema: ApiObject
  required: boolean
  example?: unknown
  document: ApiObject
}) {
  const type = Array.isArray(schema.type) ? schema.type.map(asText).join(" | ") : asText(schema.type)
  const item = resolveReference(document, schema.items)
  const format = asText(schema.format)
  const isFile = type === "file" || format === "binary" || (type === "array" && (item.type === "file" || item.format === "binary"))
  const typeLabel = isFile ? (type === "array" ? "file[]" : "file") : type === "array" && item.type ? `${asText(item.type)}[]` : type
  const description = asText(definition.description) || asText(schema.description)

  return (
    <div className="grid min-w-0 gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <code className="break-all text-sm font-semibold text-white">{name}</code>
          {required && <span className="rounded bg-amber-400/10 px-1.5 py-0.5 text-xs text-amber-200">Wajib</span>}
          {definition.deprecated === true && <span className="text-xs text-amber-200">Deprecated</span>}
        </div>
        {(typeLabel || format) && <p className="mt-1 break-words font-mono text-xs text-cyan-200">{typeLabel}{format && !isFile && ` (${format})`}</p>}
      </div>
      <div className="min-w-0 space-y-2">
        {description && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-zinc-300">{description}</p>}
        {definition.$ref ? <code className="break-all text-xs text-zinc-400">{asText(definition.$ref)}</code> : null}
        <dl className="flex flex-wrap gap-2 empty:hidden">
          {fieldConstraints.filter(([key]) => Object.hasOwn(schema, key)).map(([key, label]) => (
            <div key={key} className="flex max-w-full flex-wrap items-baseline gap-x-2 rounded-md bg-white/5 px-2 py-1 text-xs">
              <dt className="text-zinc-400">{label}</dt>
              <dd className="whitespace-pre-wrap break-all font-mono text-zinc-200">{formatFieldValue(schema[key])}</dd>
            </div>
          ))}
        </dl>
        {example !== undefined && !isFile && (
          <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
            <p className="text-xs text-zinc-400">Contoh nilai</p>
            <code className="mt-1 block whitespace-pre-wrap break-all text-sm text-zinc-100">{formatFieldValue(example)}</code>
          </div>
        )}
      </div>
    </div>
  )
}

const fieldsStyle = "divide-y divide-white/10 rounded-xl border border-white/10 bg-black/15"

function ParameterGroups({ parameters, document }: { parameters: ApiObject[]; document: ApiObject }) {
  const groups = new Map<string, ApiObject[]>()
  for (const parameter of parameters) {
    const location = asText(parameter.in)
    const group = groups.get(location) ?? []
    group.push(parameter)
    groups.set(location, group)
  }

  const labels: Record<string, string> = { query: "Query parameter", path: "Path parameter", header: "Header", cookie: "Cookie", formData: "Field formulir" }

  return (
    <section className="space-y-4">
      {[...groups].map(([location, entries]) => (
        <div key={location}>
          <h3 className="mb-2 font-semibold text-white">{Object.hasOwn(labels, location) ? labels[location] : "Parameter"}</h3>
          <div className={fieldsStyle}>
            {entries.map((parameter) => {
              const content = asObject(Object.values(asObject(parameter.content))[0])
              const schema = resolveReference(document, parameter.schema ?? content.schema ?? parameter)
              const namedExample = Object.values(asObject(parameter.examples ?? content.examples))[0]
              const exampleEntry = resolveReference(document, namedExample)
              const example = [
                parameter.example,
                content.example,
                exampleEntry.value,
                schema.example,
                Array.isArray(schema.examples) ? schema.examples[0] : undefined,
              ].find((value) => value !== undefined)
              return (
                <FieldRow
                  key={asText(parameter.name) || asText(parameter.$ref)}
                  name={asText(parameter.name) || "Referensi parameter"}
                  definition={parameter}
                  schema={schema}
                  required={parameter.required === true || location === "path"}
                  example={example}
                  document={document}
                />
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}

const selectStyle = "max-w-full rounded-lg border border-white/15 bg-[#0d111a] px-3 py-2 text-sm text-white"

function RequestBody({ body, document }: { body: ApiObject; document: ApiObject }) {
  const [media, setMedia] = useState("")
  const [exampleName, setExampleName] = useState("")
  const [showSchema, setShowSchema] = useState(false)
  const content = asObject(body.content)
  const mediaTypes = Object.keys(content)
  const mediaType = media || mediaTypes[0]
  const entry = asObject(content[mediaType])
  const examples = Object.entries(asObject(entry.examples))
  const selectedExample = examples.find(([name]) => name === exampleName) ?? examples[0]
  const example = resolveReference(document, selectedExample?.[1])
  const hasSchema = entry.schema !== undefined
  const bodySchema = resolveReference(document, entry.schema)
  const isForm = mediaType?.startsWith("multipart/") || mediaType === "application/x-www-form-urlencoded"
  const formFields = isForm ? Object.entries(asObject(bodySchema.properties)).flatMap(([name, value]) => {
    const schema = resolveReference(document, value)
    return schema.readOnly === true ? [] : [{ name, schema }]
  }) : []
  const requiredFields = Array.isArray(bodySchema.required) ? bodySchema.required : []

  let payload: unknown
  if (!showSchema) {
    if (Object.hasOwn(example, "value")) payload = example.value
    else if (!selectedExample && Object.hasOwn(entry, "example")) payload = entry.example
    else if (!example.externalValue && hasSchema) payload = sampleSchema(document, entry.schema, "request")
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold text-white">
          Request body
          {body.required === true && <span className="ml-2 text-xs font-medium text-amber-200">Wajib</span>}
        </h3>
        {mediaTypes.length > 1 ? (
          <select aria-label="Tipe konten request body" className={selectStyle} value={mediaType} onChange={(event) => {
            setMedia(event.target.value)
            setExampleName("")
            setShowSchema(false)
          }}>
            {mediaTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        ) : <code className="text-sm text-cyan-200">{mediaType}</code>}
      </div>
      <Description value={body.description} />
      {mediaType ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={!showSchema} className={selectStyle + " aria-pressed:border-cyan-200 aria-pressed:text-cyan-200"} onClick={() => setShowSchema(false)}>{formFields.length ? "Field formulir" : "Contoh nilai"}</button>
            {hasSchema && <button type="button" aria-pressed={showSchema} className={selectStyle + " aria-pressed:border-cyan-200 aria-pressed:text-cyan-200"} onClick={() => setShowSchema(true)}>Skema</button>}
            {!showSchema && examples.length > 1 && (
              <select aria-label="Contoh request body" className={selectStyle} value={selectedExample?.[0]} onChange={(event) => setExampleName(event.target.value)}>
                {examples.map(([name, value]) => <option key={name} value={name}>{asText(resolveReference(document, value).summary) || name}</option>)}
              </select>
            )}
          </div>
          {showSchema ? <DetailsBlock value={entry.schema === false || entry.schema === true ? entry.schema : resolveReference(document, entry.schema)} /> : (
            <>
              <Description value={example.description} />
              {formFields.length > 0 ? (
                <div className={`mt-3 ${fieldsStyle}`}>
                  {formFields.map(({ name, schema }) => (
                    <FieldRow
                      key={name}
                      name={name}
                      definition={schema}
                      schema={schema}
                      required={requiredFields.includes(name)}
                      example={Object.hasOwn(asObject(payload), name) ? asObject(payload)[name] : undefined}
                      document={document}
                    />
                  ))}
                </div>
              ) : payload === undefined ? (
                <p className="mt-3 break-words text-sm text-zinc-400">{asText(example.externalValue) || "Contoh payload tidak tersedia."}</p>
              ) : typeof payload === "string" && !/(?:\/|\+)json(?:;|$)/i.test(mediaType) ? (
                <pre className="mt-2 overflow-auto rounded-lg bg-black/30 p-3 text-xs leading-6 text-zinc-300">{payload}</pre>
              ) : <DetailsBlock value={payload} />}
            </>
          )}
        </>
      ) : <Description value={body.$ref} />}
    </section>
  )
}

function ResponseSchema({ document, value, ancestors = [] }: {
  document: ApiObject
  value: unknown
  ancestors?: ApiObject[]
}) {
  if (typeof value === "boolean") return <p className="text-sm text-zinc-400">{value ? "Menerima nilai apa pun." : "Skema tidak mengizinkan nilai apa pun."}</p>

  const schema = resolveReference(document, value)
  const reference = asText(asObject(value).$ref)
  if (ancestors.includes(schema) || ancestors.length >= 12) {
    return <p className="break-all text-xs text-zinc-400">{reference || "Skema bersarang"}</p>
  }

  const next = [...ancestors, schema]
  const required = Array.isArray(schema.required) ? schema.required : []
  const properties = Object.entries(asObject(schema.properties)).filter(([, property]) => resolveReference(document, property).writeOnly !== true)
  const branches = [
    ...(schema.items !== undefined ? [{ name: "Item array", value: schema.items }] : []),
    ...["allOf", "oneOf", "anyOf"].flatMap((key) => {
      const entries = schema[key]
      return Array.isArray(entries) ? entries.map((value, index) => ({ name: `${key} ${index + 1}`, value })) : []
    }),
    ...(schema.additionalProperties !== undefined ? [{ name: "Properti tambahan", value: schema.additionalProperties }] : []),
  ]

  return (
    <div className={fieldsStyle}>
      <FieldRow name={asText(schema.title) || reference.split("/").at(-1) || "Payload"} schema={schema} definition={schema} required={false} document={document} example={schema.example} />
      {properties.map(([name, property]) => {
        const field = resolveReference(document, property)
        const nested = field.properties || field.items || field.allOf || field.oneOf || field.anyOf || field.additionalProperties !== undefined
        return (
          <div key={name}>
            <FieldRow name={name} schema={field} definition={field} required={required.includes(name)} document={document} example={field.example} />
            {nested ? (
              <details className="mx-4 mb-3 rounded-lg border border-white/10 px-3 py-2">
                <summary className="cursor-pointer text-xs text-cyan-200">Lihat struktur {name}</summary>
                <div className="mt-2"><ResponseSchema document={document} value={property} ancestors={next} /></div>
              </details>
            ) : null}
          </div>
        )
      })}
      {branches.map((branch) => (
        <details key={branch.name} className="px-4 py-3">
          <summary className="cursor-pointer text-sm text-cyan-200">{branch.name}</summary>
          <div className="mt-2"><ResponseSchema document={document} value={branch.value} ancestors={next} /></div>
        </details>
      ))}
    </div>
  )
}

function ResponseDetails({ status, response, document, produces }: {
  status: string
  response: unknown
  document: ApiObject
  produces: unknown
}) {
  const [selectedMedia, setSelectedMedia] = useState("")
  const [selectedExample, setSelectedExample] = useState("")
  const [showSchema, setShowSchema] = useState(false)
  const details = resolveReference(document, response)
  const legacyExamples = asObject(details.examples)
  const legacyTypes = new Set([
    ...Object.keys(legacyExamples),
    ...(details.schema !== undefined ? (Array.isArray(produces) && produces.length ? produces.map(asText).filter(Boolean) : ["application/json"]) : []),
  ])
  const content = document.swagger === "2.0"
    ? Object.fromEntries([...legacyTypes].map((type) => [type, { schema: details.schema, example: legacyExamples[type] }]))
    : asObject(details.content)
  const mediaTypes = Object.keys(content)
  const mediaType = selectedMedia || mediaTypes[0]
  const entry = asObject(content[mediaType])
  const examples = Object.entries(asObject(entry.examples))
  const exampleEntry = examples.find(([name]) => name === selectedExample) ?? examples[0]
  const example = resolveReference(document, exampleEntry?.[1])
  const headers = Object.entries(asObject(details.headers))
  const hasSchema = entry.schema !== undefined

  let payload: unknown
  if (!showSchema) {
    if (Object.hasOwn(example, "value")) payload = example.value
    else if (!exampleEntry && entry.example !== undefined) payload = entry.example
    else if (!example.externalValue && hasSchema) payload = sampleSchema(document, entry.schema, "response")
  }

  return (
    <details className="rounded-xl border border-white/10 bg-black/15">
      <summary className="cursor-pointer break-words px-4 py-3 text-sm text-zinc-300">
        <code className={`mx-2 rounded-md px-2 py-1 font-semibold ${status.startsWith("2") ? "bg-emerald-400/10 text-emerald-200" : /^[45]/.test(status) ? "bg-red-400/10 text-red-200" : "bg-white/10 text-zinc-200"}`}>{status}</code>
        {asText(details.description) || asText(details.$ref)}
      </summary>
      <div className="space-y-4 border-t border-white/10 p-4">
        {mediaType && (
          <section aria-label="Payload respons">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button type="button" className={selectStyle + " aria-pressed:border-cyan-200 aria-pressed:text-cyan-200"} aria-pressed={!showSchema} onClick={() => setShowSchema(false)}>Contoh payload</button>
                {hasSchema && <button type="button" className={selectStyle + " aria-pressed:border-cyan-200 aria-pressed:text-cyan-200"} aria-pressed={showSchema} onClick={() => setShowSchema(true)}>Struktur respons</button>}
              </div>
              {mediaTypes.length > 1 ? (
                <select aria-label="Tipe konten respons" className={selectStyle} value={mediaType} onChange={(event) => {
                  setSelectedMedia(event.target.value)
                  setSelectedExample("")
                  setShowSchema(false)
                }}>
                  {mediaTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
              ) : <code className="break-all text-xs text-cyan-200">{mediaType}</code>}
            </div>
            {showSchema ? <div className="mt-3"><ResponseSchema document={document} value={entry.schema} /></div> : (
              <>
                {examples.length > 1 && (
                  <select aria-label="Contoh respons" className={selectStyle + " mt-3"} value={exampleEntry?.[0]} onChange={(event) => setSelectedExample(event.target.value)}>
                    {examples.map(([name, value]) => <option key={name} value={name}>{asText(resolveReference(document, value).summary) || name}</option>)}
                  </select>
                )}
                <Description value={example.description} />
                {payload === undefined ? (
                  <p className="mt-3 break-words text-sm text-zinc-400">{asText(example.externalValue) || "Contoh payload tidak tersedia."}</p>
                ) : typeof payload === "string" && !/(?:\/|\+)json(?:;|$)/i.test(mediaType) ? (
                  <pre className="mt-3 overflow-auto rounded-lg bg-black/30 p-3 text-xs leading-6 text-zinc-300">{payload}</pre>
                ) : <DetailsBlock value={payload} />}
              </>
            )}
          </section>
        )}
        {headers.length > 0 && (
          <section>
            <h4 className="mb-2 text-sm font-semibold text-white">Header respons</h4>
            <div className={fieldsStyle}>
              {headers.map(([name, value]) => {
                const header = resolveReference(document, value)
                const schema = resolveReference(document, header.schema ?? header)
                return <FieldRow key={name} name={name} definition={header} schema={schema} required={header.required === true} document={document} example={Object.hasOwn(header, "example") ? header.example : schema.example} />
              })}
            </div>
          </section>
        )}
        {!mediaType && !headers.length && !details.$ref && <p className="text-sm text-zinc-400">Spesifikasi tidak mencantumkan payload atau header untuk status ini.</p>}
      </div>
    </details>
  )
}

function Operation({ id, method, path, operation, sharedParameters, document, host, token }: {
  method: string
  path: string
  operation: ApiObject
  sharedParameters: unknown
  id: string
  document: ApiObject
  host: string
  token: string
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
  const bodyParameter = document.swagger === "2.0" ? [...parameters.values()].find((parameter) => parameter.in === "body") : undefined
  const consumes = operation.consumes ?? document.consumes
  const mediaTypes = Array.isArray(consumes) && consumes.length ? consumes : ["application/json"]
  const requestBody = bodyParameter ? {
    required: bodyParameter.required,
    description: bodyParameter.description,
    content: Object.fromEntries(mediaTypes.map((type) => [type, { schema: bodyParameter.schema }])),
  } : resolveReference(document, operation.requestBody)
  const shownParameters = [...parameters.values()].filter((parameter) => parameter !== bodyParameter)
  const fields = shownParameters.flatMap((parameter) => {
    const name = asText(parameter.name)
    const location = asText(parameter.in)
    if (!name || !["path", "query", "header"].includes(location)) return []
    const schema = resolveReference(document, parameter.schema ?? parameter)
    const initial = Object.hasOwn(schema, "default") ? formatFieldValue(schema.default) : ""
    return [{ name, location, required: parameter.required === true || location === "path", initial: initial ?? "" }]
  })
  const requestContent: RequestContent[] = ["get", "head"].includes(method) ? [] : Object.entries(asObject(requestBody.content)).map(([type, value]) => {
    const entry = asObject(value)
    const schema = resolveReference(document, entry.schema)
    const namedExample = resolveReference(document, Object.values(asObject(entry.examples))[0])
    const example = [namedExample.value, entry.example, sampleSchema(document, entry.schema, "request")].find((item) => item !== undefined)
    const isForm = type === "multipart/form-data" || type === "application/x-www-form-urlencoded"
    const required = Array.isArray(schema.required) ? schema.required : []
    return {
      type,
      required: requestBody.required === true,
      example: (/(?:\/|\+)json(?:;|$)/i.test(type) ? formatDetails(example) : formatFieldValue(example)) ?? "",
      fields: isForm ? Object.entries(asObject(schema.properties)).flatMap(([name, field]) => {
        const property = resolveReference(document, field)
        if (property.readOnly === true) return []
        const exampleObject = asObject(example)
        const initial = Object.hasOwn(exampleObject, name) ? formatFieldValue(exampleObject[name]) : ""
        return [{ name, location: "body", required: required.includes(name), initial: initial ?? "", file: type === "multipart/form-data" && property.format === "binary" }]
      }) : undefined,
    }
  })
  if (document.swagger === "2.0" && requestContent.length === 0 && !["get", "head"].includes(method)) {
    const formFields = shownParameters.filter((parameter) => parameter.in === "formData")
    if (formFields.length) {
      const type = mediaTypes.includes("multipart/form-data") || formFields.some((parameter) => parameter.type === "file")
        ? "multipart/form-data" : "application/x-www-form-urlencoded"
      requestContent.push({ type, example: "", fields: formFields.map((parameter) => ({
        name: asText(parameter.name), location: "body", required: parameter.required === true,
        initial: formatFieldValue(parameter.default) ?? "", file: parameter.type === "file",
      })) })
    }
  }
  const responses = Object.entries(asObject(operation.responses))

  return (
    <details id={id} className={`scroll-mt-24 ${panel}`}>
      <summary className="cursor-pointer px-4 py-3 text-zinc-400">
        <span className={`mx-2 inline-block min-w-16 rounded px-2 py-1 text-center text-xs font-semibold uppercase ${methodStyles[method] ?? "bg-white/10 text-zinc-200"}`}>{method}</span>
        <code className="break-all text-sm text-white">{path}</code>
        {operation.deprecated === true && <span className="ml-3 text-xs text-amber-200">Deprecated</span>}
        <span className="ml-3 text-sm">{asText(operation.summary)}</span>
      </summary>
      <div className="space-y-5 border-t border-white/10 p-4">
        <Description value={operation.description} />
        {shownParameters.length > 0 && <ParameterGroups parameters={shownParameters} document={document} />}
        {Object.keys(requestBody).length > 0 && <RequestBody body={requestBody} document={document} />}
        <OpenApiRequestRunner host={host} token={token} method={method} path={path} fields={fields} content={requestContent} />
        {responses.length > 0 && (
          <section>
            <h3 className="mb-2 font-semibold text-white">Respons</h3>
            <div className="space-y-2">
              {responses.map(([status, response]) => (
                <ResponseDetails key={status} status={status} response={response} document={document} produces={operation.produces ?? document.produces} />
              ))}
            </div>
          </section>
        )}
      </div>
    </details>
  )
}

function normalizeApiHost(value: string) {
  const url = new URL(value.trim())
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Masukkan URL HTTP atau HTTPS tanpa kredensial, query, atau fragmen.")
  }
  return url.href.replace(/\/+$/, "")
}

type SavedSpec = { id: string; name: string; source: string; originalName?: string }
const specsStorageKey = "openapi-viewer:specs"

function readSavedSpecs(): SavedSpec[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(specsStorageKey) ?? "[]")
    return Array.isArray(items) ? items.filter((item): item is SavedSpec =>
      typeof item?.id === "string" && typeof item?.name === "string" && typeof item?.source === "string",
    ) : []
  } catch {
    return []
  }
}

function jumpToDetails(id: string) {
  const target = window.document.getElementById(id)
  if (!(target instanceof HTMLDetailsElement)) return
  const group = target.parentElement?.closest("details")
  if (group) group.open = true
  target.open = true
  target.querySelector("summary")?.focus({ preventScroll: true })
  target.scrollIntoView({ block: "start" })
}

export function OpenApiViewerPage() {
  const [saved, setSaved] = useState(readSavedSpecs)
  const [editingId, setEditingId] = useState<string>()
  const [loaded, setLoaded] = useState<{ id: string; name: string; document: ApiObject }>()
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [host, setHost] = useState("")
  const [lockedHost, setLockedHost] = useState("")
  const [hostError, setHostError] = useState("")
  const [token, setToken] = useState("")
  const uploadId = useRef(0)

  async function openSpec(input: File | SavedSpec) {
    const id = ++uploadId.current
    setError("")
    try {
      const { parse } = await import("yaml")
      const source = input instanceof File ? await input.text() : input.source
      const document = asObject(parse(source))
      const version = asText(document.openapi)
      const info = asObject(document.info)
      if ((!/^3\.\d+\.\d+(?:[-+].+)?$/.test(version) && document.swagger !== "2.0") || !asText(info.title) || !asText(info.version)) {
        throw new Error("File harus berisi spesifikasi OpenAPI 3.x atau Swagger 2.0 dengan judul dan versi API.")
      }
      if (id !== uploadId.current) return

      let spec = input instanceof File
        ? readSavedSpecs().find((entry) => (entry.originalName ?? entry.name) === input.name && entry.source === source)
        : readSavedSpecs().find((entry) => entry.id === input.id) ?? input
      if (!spec) {
        spec = { id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join(""), name: input.name, source }
        const next = [spec, ...readSavedSpecs()]
        try {
          localStorage.setItem(specsStorageKey, JSON.stringify(next))
          setSaved(next)
        } catch {
          setError(`${input.name} dibuka, tetapi penyimpanan lokal penuh atau tidak tersedia.`)
        }
      }
      if (loaded?.id === spec.id) return
      setLoaded({ id: spec.id, name: spec.name, document })
      setQuery("")
      setLockedHost("")
      setHostError("")
      setToken("")
      const server = Array.isArray(document.servers) ? asText(asObject(document.servers[0]).url) : ""
      const scheme = Array.isArray(document.schemes) ? asText(document.schemes[0]) : ""
      const swaggerHost = asText(document.host)
      const candidate = server || (swaggerHost ? `${scheme || "https"}://${swaggerHost}${asText(document.basePath)}` : "")
      setHost(/^https?:\/\//i.test(candidate) && !candidate.includes("{") ? candidate : "")
    } catch (cause) {
      if (id !== uploadId.current) return
      setError(`${input.name} gagal dibuka. ${cause instanceof Error ? cause.message : "Periksa format file."}`)
    }
  }

  function renameSpec(id: string, name: string) {
    const trimmed = name.trim()
    if (!trimmed) {
      setError("Nama file tidak boleh kosong.")
      return
    }
    try {
      const current = readSavedSpecs()
      const spec = current.find((entry) => entry.id === id)
      if (!spec) throw new Error("File tidak ditemukan.")
      const renamed = { ...spec, name: trimmed, originalName: spec.originalName ?? spec.name }
      const next = current.map((entry) => entry.id === id ? renamed : entry)
      localStorage.setItem(specsStorageKey, JSON.stringify(next))
      setSaved(next)
      setLoaded((entry) => entry?.id === id ? { ...entry, name: trimmed } : entry)
      setEditingId(undefined)
      setError("")
    } catch {
      setError("Nama file gagal disimpan di browser.")
    }
  }

  function removeSpec(id: string) {
    ++uploadId.current
    try {
      const next = readSavedSpecs().filter((entry) => entry.id !== id)
      localStorage.setItem(specsStorageKey, JSON.stringify(next))
      setSaved(next)
      if (loaded?.id === id) {
        setLoaded(undefined)
        setToken("")
        setLockedHost("")
      }
      setError("")
    } catch {
      setError("File gagal dihapus dari penyimpanan lokal.")
    }
  }

  function toggleHostLock() {
    if (lockedHost) {
      setLockedHost("")
      setToken("")
      return
    }
    try {
      const normalized = normalizeApiHost(host)
      setHost(normalized)
      setLockedHost(normalized)
      setHostError("")
    } catch {
      setHostError("Masukkan URL host HTTP atau HTTPS yang valid, misalnya https://api.example.com.")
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
  const tags = new Map<string, string>()
  if (Array.isArray(document.tags)) {
    for (const entry of document.tags) {
      const tag = asObject(entry)
      const name = asText(tag.name)
      if (name) tags.set(name, asText(tag.description))
    }
  }
  const groups = new Map([...tags.keys()].map((tag) => [tag, [] as typeof endpoints]))
  const search = query.trim().toLowerCase()
  let matchCount = 0
  for (const endpoint of endpoints) {
    const { method, path, operation } = endpoint
    const names = Array.isArray(operation.tags) ? operation.tags.map(asText).filter(Boolean) : []
    const endpointTags = new Set(names.length ? names : ["default"])
    const searchable = `${method} ${path} ${asText(operation.summary)} ${asText(operation.operationId)}`.toLowerCase()
    const matchingTags = [...endpointTags].filter((name) => searchable.includes(search) || name.toLowerCase().includes(search))
    if (matchingTags.length) matchCount++
    for (const name of matchingTags) {
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name)?.push(endpoint)
    }
  }
  const visibleGroups = [...groups].filter(([, operations]) => operations.length).map(([tag, operations], index) => {
    const id = `openapi-tag-${index}`
    return { id, tag, operations: operations.map((endpoint, position) => ({ ...endpoint, id: `${id}-endpoint-${position}` })) }
  })
  const servers = Array.isArray(document.servers) ? document.servers : []
  const schemas = Object.entries(asObject(asObject(document.components).schemas ?? document.definitions))

  return (
    <section id="openapi-viewer" className="mx-auto w-full max-w-7xl px-5 py-16 md:py-24">
      <p className="mb-3 text-sm font-medium text-cyan-200">Mini App</p>
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">OpenAPI Viewer</h1>
      <p className="mt-3 text-zinc-400">Buka spesifikasi API untuk melihat endpoint, parameter, respons, dan skema.</p>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto" aria-label="Sidebar OpenAPI">
          <section className={`p-4 ${panel}`} aria-label="Spesifikasi tersimpan">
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
                if (file) void openSpec(file)
                event.currentTarget.value = ""
              }}
            />
            <p className="mt-2 text-xs text-zinc-400" id="openapi-file-help">YAML atau JSON · disimpan di browser ini</p>
            {error && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-red-300" role="alert">{error}</p>}
            <h2 className="mb-2 mt-5 border-t border-white/10 pt-4 text-sm font-semibold text-white">Spesifikasi tersimpan</h2>
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {saved.map((spec) => (
                <li key={spec.id} className={`rounded-lg ${loaded?.id === spec.id ? "bg-cyan-200/10 text-cyan-100" : "text-zinc-300"}`}>
                  {editingId === spec.id ? (
                    <form className="space-y-2 p-2" onSubmit={(event) => {
                      event.preventDefault()
                      renameSpec(spec.id, String(new FormData(event.currentTarget).get("name") ?? ""))
                    }} onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault()
                        setEditingId(undefined)
                        setError("")
                      }
                    }}>
                      <label className="block space-y-1 text-xs">
                        <span>Nama file</span>
                        <input className={selectStyle + " w-full"} name="name" type="text" defaultValue={spec.name} required autoFocus onFocus={(event) => event.currentTarget.select()} />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button type="button" className="rounded-md px-2 py-1 text-sm hover:bg-white/10" onClick={() => {
                          setEditingId(undefined)
                          setError("")
                        }}>Batal</button>
                        <button type="submit" className="rounded-md bg-cyan-200 px-2 py-1 text-sm font-semibold text-slate-950">Simpan</button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button type="button" aria-current={loaded?.id === spec.id ? "true" : undefined} title={spec.name} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/5" onClick={() => void openSpec(spec)}>
                        <FileCode className="size-4 shrink-0" aria-hidden="true" /><span className="truncate">{spec.name}</span>
                      </button>
                      <button type="button" className="shrink-0 rounded-md p-2 hover:bg-white/10" aria-label={`Ubah nama ${spec.name}`} title="Ubah nama" onClick={() => {
                        setEditingId(spec.id)
                        setError("")
                      }}>
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                      <button type="button" className="shrink-0 rounded-md p-2 hover:bg-red-400/10 hover:text-red-200" aria-label={`Hapus ${spec.name}`} onClick={() => removeSpec(spec.id)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {saved.length === 0 && <p className="text-sm text-zinc-400">Belum ada file tersimpan.</p>}
          </section>
          {loaded && endpoints.length > 0 && (
            <nav key={loaded.id} className={`p-4 ${panel}`} aria-labelledby="openapi-navigation">
              <h2 id="openapi-navigation" className="mb-2 text-sm font-semibold text-white">Tag dan endpoint</h2>
              <div className="space-y-1 max-lg:max-h-64 max-lg:overflow-y-auto">
                {visibleGroups.map(({ tag, operations }) => (
                  <details key={tag} className="rounded-lg border border-white/10">
                    <summary className="cursor-pointer break-words px-2 py-2 text-sm font-medium text-zinc-200">
                      {tag} <span className="ml-1 text-xs text-zinc-400">({operations.length})</span>
                    </summary>
                    <ul className="space-y-1 px-1 pb-1">
                      {operations.map((endpoint) => (
                        <li key={`${endpoint.method} ${endpoint.path}`}>
                          <button type="button" className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-white/10 focus-visible:bg-white/10" onClick={() => jumpToDetails(endpoint.id)}>
                            <span className={`mt-0.5 shrink-0 rounded px-1 py-0.5 text-[10px] font-semibold uppercase ${methodStyles[endpoint.method] ?? "bg-white/10 text-zinc-200"}`}>{endpoint.method}</span>
                            <code className="min-w-0 break-all text-xs leading-5 text-zinc-200">{endpoint.path}</code>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
                {visibleGroups.length === 0 && <p className="text-xs text-zinc-400">Tidak ada endpoint yang cocok.</p>}
              </div>
            </nav>
          )}
        </aside>

        {loaded ? (
          <div className="min-w-0 space-y-8" key={loaded.id}>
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

            <section className={`p-5 ${panel}`} aria-labelledby="openapi-connection-heading">
              <h2 className="mb-4 flex items-center gap-2 font-semibold text-white" id="openapi-connection-heading">
                <LockKeyhole className="size-4 text-cyan-200" aria-hidden="true" /> Koneksi API
              </h2>
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-48 flex-1 space-y-1 text-sm text-zinc-300">
                  <span>Host API</span>
                  <input type="url" className={selectStyle + " w-full read-only:opacity-70"} placeholder="https://api.example.com" value={host} readOnly={Boolean(lockedHost)} onChange={(event) => setHost(event.target.value)} />
                </label>
                <button type="button" className={selectStyle} onClick={toggleHostLock}>{lockedHost ? "Buka kunci" : "Kunci host"}</button>
              </div>
              {hostError && <p className="mt-2 text-sm text-red-300" role="alert">{hostError}</p>}
              <label className="mt-4 block space-y-1 text-sm text-zinc-300">
                <span>Authorization · Bearer token</span>
                <input type="password" autoComplete="off" className={selectStyle + " w-full disabled:opacity-60"} placeholder="JWT (opsional)" value={token} disabled={!lockedHost} onChange={(event) => setToken(event.target.value)} />
              </label>
            </section>

            <section>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-white">Endpoint <span className="ml-1 text-sm text-zinc-400">({matchCount})</span></h2>
                {endpoints.length > 0 && (
                  <input
                    type="search"
                    aria-label="Cari endpoint"
                    placeholder="Cari endpoint atau tag"
                    className="w-full rounded-lg border border-white/15 bg-[#0d111a] px-3 py-2 text-sm text-white sm:w-72"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                )}
              </div>
              <div className="space-y-2">
                {visibleGroups.map(({ id, tag, operations }) => (
                  <details key={tag} id={id} open className="group scroll-mt-24 border-b border-white/10 pb-3">
                    <summary className="cursor-pointer break-words py-2 text-base font-semibold text-white">
                      {tag} <span className="ml-1 text-sm font-normal text-zinc-400">({operations.length})</span>
                    </summary>
                    <Description value={tags.get(tag)} />
                    <div className="mt-3 space-y-2">
                      {operations.map((endpoint) => <Operation key={`${endpoint.method} ${endpoint.path}`} {...endpoint} document={document} host={lockedHost} token={token} />)}
                    </div>
                  </details>
                ))}
                {matchCount === 0 && <p className="text-sm text-zinc-400">{endpoints.length ? "Tidak ada endpoint yang cocok." : "Spesifikasi ini belum memiliki endpoint."}</p>}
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
        ) : (
          <div className={`p-5 text-sm text-zinc-400 ${panel}`}>Buka file OpenAPI atau pilih file dari daftar untuk melihat endpoint.</div>
        )}
      </div>
    </section>
  )
}
