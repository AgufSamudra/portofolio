import { useRef, useState } from "react"
import { Download, FileText, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import "./ResumeGeneratorPage.css"

const contactFields = [
  ["name", "Nama lengkap"],
  ["email", "Email"],
  ["phone", "Telepon"],
  ["linkedin", "URL LinkedIn"],
  ["location", "Lokasi"],
  ["website", "URL Portofolio"],
] as const

const sections = [
  { key: "experience", title: "Experience", fields: ["Perusahaan", "Posisi", "Periode"] },
  { key: "education", title: "Education", fields: ["Institusi", "Program studi", "Periode"] },
  { key: "certifications", title: "Certifications", fields: ["Nama sertifikasi", "Penerbit", "Tahun"] },
  { key: "open", title: "Open Project", fields: ["Nama proyek", "Teknologi", "Periode"] },
  { key: "internal", title: "Internal Project", fields: ["Nama proyek", "Teknologi", "Periode"] },
] as const

type Section = (typeof sections)[number]
type Entry = { id: string; title: string; detail: string; period: string; bullets: string }
type Resume = Record<(typeof contactFields)[number][0], string> & {
  summary: string
  skills: string
  entries: Record<Section["key"], Entry[]>
}

const blank: Resume = {
  name: "", email: "", phone: "", linkedin: "", location: "", website: "",
  summary: "", skills: "",
  entries: { experience: [], education: [], certifications: [], open: [], internal: [] },
}

const sample: Resume = {
  name: "Nama Disamarkan",
  email: "kandidat@example.com",
  phone: "+62 8xx xxxx xxxx",
  linkedin: "",
  location: "Kota Contoh, Indonesia",
  website: "https://example.com",
  summary: "Software engineer with experience building web applications and maintaining internal tools. Interested in making everyday workflows easier for users.",
  skills: "Languages: JavaScript, SQL\nTools: React, PostgreSQL\nLanguages spoken: Indonesian, English",
  entries: {
    experience: [{ id: "sample-work", title: "Perusahaan Contoh", detail: "Software Engineer", period: "2022 – Present", bullets: "Built reporting tools for an operations team.\nImproved reliability by adding automated checks." }],
    education: [{ id: "sample-education", title: "Universitas Contoh", detail: "B.Sc. in Computer Science", period: "2018 – 2022", bullets: "" }],
    certifications: [{ id: "sample-certificate", title: "Cloud Fundamentals", detail: "Penerbit Contoh", period: "2023", bullets: "" }],
    open: [],
    internal: [],
  },
}

const entryFields = ["title", "detail", "period"] as const
const inputStyle = "mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090f] px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
const editorButtonStyle = "border-white/20 bg-white/10 text-zinc-100 hover:bg-white/20 hover:text-white"
const panelStyle = "rounded-xl border border-white/10 bg-[#0d111a] p-4 sm:p-5"
const lines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean)
const filled = (entry: Entry) => [entry.title, entry.detail, entry.period, entry.bullets].some((value) => value.trim())

function webLink(value: string) {
  if (!value.trim()) return undefined
  try {
    const url = new URL(value.includes("://") ? value.trim() : `https://${value.trim()}`)
    if (url.protocol === "https:" || url.protocol === "http:") return url.href
  } catch {
    return undefined
  }
}

function RequiredMark() {
  return <span className="ml-1 text-red-400"><span aria-hidden="true">*</span><span className="sr-only"> (wajib)</span></span>
}

function ResumePreview({ resume, previewRef }: { resume: Resume; previewRef: React.Ref<HTMLElement> }) {
  const contacts = [
    resume.name.trim(),
    resume.email.trim() && <a href={`mailto:${resume.email.trim()}`}>{resume.email.trim()}</a>,
    resume.phone.trim(),
    resume.linkedin.trim() && <a href={webLink(resume.linkedin)}>LinkedIn</a>,
    resume.location.trim(),
  ].filter(Boolean)

  function renderEntries(section: Section) {
    const entries = resume.entries[section.key].filter(filled)
    if (!entries.length) return null
    if (section.key === "certifications") {
      return (
        <>
          <h2>{section.title}</h2>
          <ul>{entries.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.title}</strong>{[entry.detail, entry.period].filter((value) => value.trim()).map((value, index) =>
                <span key={index}>{entry.title.trim() || index ? " | " : ""}{value}</span>
              )}
              {lines(entry.bullets).map((line, index) => <p key={index}>{line}</p>)}
            </li>
          ))}</ul>
        </>
      )
    }

    return (
      <>
        {section.key === "open" || section.key === "internal" ? <h3>{section.title}</h3> : <h2>{section.title}</h2>}
        {entries.map((entry) => {
          const bullets = lines(entry.bullets)
          return (
            <div className="resume-entry" key={entry.id}>
              {entry.title.trim() && <p className="resume-entry-title"><strong>{entry.title}</strong></p>}
              {(entry.detail.trim() || entry.period.trim()) && <p className="resume-entry-detail">
                <strong className="resume-muted">{entry.detail}</strong>
                {entry.detail.trim() && entry.period.trim() && " | "}
                {entry.period}
              </p>}
              {bullets.length > 0 && <ul>{bullets.map((line, index) => <li key={index}>{line}</li>)}</ul>}
            </div>
          )
        })}
      </>
    )
  }

  return (
    <article ref={previewRef} className="resume-paper" lang="en" aria-label="Pratinjau resume">
      {(contacts.length > 0 || resume.website.trim()) && <div className="resume-contact">
        <p>{contacts.map((contact, index) => <span key={index}>{index > 0 && " | "}{contact}</span>)}</p>
        {resume.website.trim() && <p><a href={webLink(resume.website)}>{resume.website.trim()}</a></p>}
      </div>}
      {resume.summary.trim() && <><h2>Summary</h2><p className="resume-summary">{resume.summary.trim()}</p></>}
      {sections.slice(0, 3).map((section) => <div key={section.key}>{renderEntries(section)}</div>)}
      {(resume.entries.open.some(filled) || resume.entries.internal.some(filled)) && (
        <div>
          <h2>Project</h2>
          {sections.slice(3).map((section) => <div key={section.key}>{renderEntries(section)}</div>)}
        </div>
      )}
      {resume.skills.trim() && (
        <>
          <h2>Skill</h2>
          {lines(resume.skills).map((line, index) => {
            const colon = line.indexOf(":")
            return <p key={index}>{colon > 0 ? <><strong>{line.slice(0, colon + 1)}</strong>{line.slice(colon + 1)}</> : line}</p>
          })}
        </>
      )}
    </article>
  )
}

export function ResumeGeneratorPage() {
  const [resume, setResume] = useState<Resume>(sample)
  const previewRef = useRef<HTMLElement>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState("")
  const missingSections = [
    !resume.name.trim() && "Data Kontak (nama lengkap)",
    !resume.summary.trim() && "Summary",
    !resume.entries.experience.some((entry) => entry.title.trim()) && "Experience (perusahaan)",
    !resume.entries.education.some((entry) => entry.title.trim()) && "Education (institusi)",
  ].filter(Boolean)
  const canExport = missingSections.length === 0

  async function exportPdf() {
    const preview = previewRef.current
    if (!preview || !canExport || exporting) return

    const snapshot = preview.cloneNode(true) as HTMLElement
    setExporting(true)
    setExportError("")
    try {
      const { downloadResumePdf } = await import("./resumePdf")
      await downloadResumePdf(snapshot, resume.name)
    } catch {
      setExportError("Gagal mengunduh PDF. Silakan coba lagi.")
    } finally {
      setExporting(false)
    }
  }

  function updateEntries(key: Section["key"], update: (entries: Entry[]) => Entry[]) {
    setResume((current) => ({ ...current, entries: { ...current.entries, [key]: update(current.entries[key]) } }))
  }

  function renderSectionEditor(section: Section) {
    return (
      <details key={section.key} className={panelStyle}>
        <summary className="cursor-pointer font-semibold">{section.title}{(section.key === "experience" || section.key === "education") && <RequiredMark />} <span className="ml-1 text-sm font-normal text-zinc-400">({resume.entries[section.key].length})</span></summary>
        <div className="mt-4 grid gap-3">
          {resume.entries[section.key].map((entry, index) => (
            <fieldset key={entry.id} className="grid min-w-0 gap-3 rounded-lg border border-white/10 p-3">
              <legend className="px-1 text-sm text-zinc-400">Entri {index + 1}</legend>
              {entryFields.map((key, fieldIndex) => (
                <label key={key} className="text-sm text-zinc-300">{section.fields[fieldIndex]}
                  <input className={inputStyle} value={entry[key]} onChange={(event) => {
                    const value = event.target.value
                    updateEntries(section.key, (entries) => entries.map((item) => item.id === entry.id ? { ...item, [key]: value } : item))
                  }} />
                </label>
              ))}
              <label className="text-sm text-zinc-300">{section.key === "certifications" ? "Detail" : "Poin deskripsi (satu per baris)"}
                <textarea className={inputStyle} rows={3} value={entry.bullets} onChange={(event) => {
                  const bullets = event.target.value
                  updateEntries(section.key, (entries) => entries.map((item) => item.id === entry.id ? { ...item, bullets } : item))
                }} />
              </label>
              <Button size="sm" variant="outline" className={`justify-self-start ${editorButtonStyle}`} onClick={() => updateEntries(section.key, (entries) => entries.filter((item) => item.id !== entry.id))}>
                <X className="size-4" /> Hapus entri {index + 1}
              </Button>
            </fieldset>
          ))}
          <Button size="sm" variant="outline" className={`justify-self-start ${editorButtonStyle}`} onClick={() => {
            const id = crypto.randomUUID()
            updateEntries(section.key, (entries) => [...entries, { id, title: "", detail: "", period: "", bullets: "" }])
          }}>
            <Plus className="size-4" /> Tambah entri
          </Button>
        </div>
      </details>
    )
  }

  return (
    <section className="resume-generator mx-auto w-full max-w-7xl px-5 py-12 md:py-16">
      <div className="resume-toolbar mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Resume Generator</h1>
          <p className="mt-3 text-zinc-400">Isi data, periksa pratinjau, lalu simpan resume sebagai PDF.</p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <Button onClick={exportPdf} disabled={!canExport || exporting} className="bg-cyan-300 text-zinc-950 hover:bg-cyan-200">
            <Download className="size-4" /> {exporting ? "Menyiapkan PDF…" : "Unduh PDF A4"}
          </Button>
          {exportError && <p className="text-sm text-red-400" role="alert">{exportError}</p>}
          {!canExport && <p className="max-w-sm text-sm text-zinc-400" role="status">Lengkapi {missingSections.join(", ")} untuk menyimpan PDF.</p>}
        </div>
      </div>
      <div className="resume-layout grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,794px)]">
        <div className="resume-editor grid gap-4">
          <div className={panelStyle}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Data Kontak<RequiredMark /></h2>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className={editorButtonStyle} onClick={() => setResume(sample)}>Muat contoh</Button>
                <Button size="sm" variant="outline" className={editorButtonStyle} onClick={() => setResume(blank)}>Kosongkan</Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {contactFields.map(([key, label]) => (
                <label key={key} className="text-sm text-zinc-300">{label}
                  <input className={inputStyle} type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                    required={key === "name"} value={resume[key]} onChange={(event) => setResume({ ...resume, [key]: event.target.value })} />
                </label>
              ))}
            </div>
          </div>
          <label className={`${panelStyle} text-sm text-zinc-300`}>
            <span className="text-base font-semibold text-zinc-100">Summary<RequiredMark /></span>
            <textarea className={inputStyle} rows={4} required value={resume.summary}
              onChange={(event) => setResume({ ...resume, summary: event.target.value })} />
          </label>
          {sections.slice(0, 3).map(renderSectionEditor)}
          <details className={panelStyle}>
            <summary className="cursor-pointer font-semibold">Project <span className="ml-1 text-sm font-normal text-zinc-400">({resume.entries.open.length + resume.entries.internal.length})</span></summary>
            <div className="mt-4 grid gap-3">
              {sections.slice(3).map(renderSectionEditor)}
            </div>
          </details>
          <label className={`${panelStyle} text-sm text-zinc-300`}>
            <span className="text-base font-semibold text-zinc-100">Skill</span>
            <textarea className={inputStyle} rows={4} value={resume.skills} placeholder="Tools: React, SQL"
              onChange={(event) => setResume({ ...resume, skills: event.target.value })} />
          </label>
        </div>
        <section className="resume-preview min-w-0 rounded-xl border border-white/10 bg-[#0d111a] p-3 sm:p-4">
          <div className="resume-preview-label mb-3 flex items-center justify-between gap-3 text-sm text-zinc-300">
            <h2 className="flex items-center gap-2 font-semibold"><FileText className="size-4" /> Pratinjau</h2>
            <span className="text-zinc-400">A4 · Arial 11 / 12 pt</span>
          </div>
          <ResumePreview resume={resume} previewRef={previewRef} />
        </section>
      </div>
    </section>
  )
}
