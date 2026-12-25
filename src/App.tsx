import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react"
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  Check,
  Clock3,
  Copy,
  FileCode,
  FileText,
  GraduationCap,
  Hash,
  LockKeyhole,
  Mail,
  Menu,
  MapPin,
  Search,
  X,
} from "lucide-react"
import { argon2id, bcrypt } from "hash-wasm"

import heroImg from "./assets/pp-compres.jpeg"
import { Button } from "@/components/ui/button"
import { ResumeGeneratorPage } from "@/components/ResumeGeneratorPage"
import { OpenApiViewerPage } from "@/components/OpenApiViewerPage"
import { AvelenneLegalPage } from "@/components/AvelenneLegalPage"

type BlogPost = {
  slug: string
  title: string
  date: string
  excerpt: string
  tags: string[]
  readingTime: string
  content: string
}

type LearnLesson = {
  slug: string
  title: string
  excerpt: string
  tags: string[]
  order: number
  category: string
  level: string
  readingTime: string
  content: string
}

const markdownFiles = import.meta.glob<string>("./content/blog/*.md", {
  eager: true,
  import: "default",
  query: "?raw",
})

const learnMarkdownFiles = import.meta.glob<string>("./content/learn-ai/**/*.md", {
  eager: true,
  import: "default",
  query: "?raw",
})

const navItems = [
  { label: "Home", href: "/" },
  { label: "Project", href: "/project" },
  { label: "Learn AI", href: "/learn-ai" },
  { label: "Blog", href: "/blog" },
]

const miniAppItems = [
  { label: "Resume Generator", href: "/mini-app/resume-generator", icon: FileText },
  { label: "Password Generator", href: "/mini-app/password-generator", icon: LockKeyhole },
  { label: "Hashing", href: "/mini-app/hashing", icon: Hash },
  { label: "OpenAPI Viewer", href: "/mini-app/openapi-viewer", icon: FileCode },
  { label: "Pasword Hash", href: "/mini-app/password-hash", icon: LockKeyhole },
]

const learnCategories = [
  { name: "Machine Learning", slug: "machine-learning", description: "Mulai dari data, model dasar, hingga evaluasi." },
  { name: "Deep Learning", slug: "deep-learning", description: "Pelajari neural network, CNN, dan proses training." },
  { name: "Generative AI", slug: "generative-ai", description: "Eksplorasi LLM, prompt engineering, dan RAG." },
]

const experiences = [
  {
    role: "AI Engineer (Backend)",
    company: "Regene Genomics",
    period: "Oct 2024 - Present",
    highlights: [
      "Led end-to-end development of a healthcare chatbot platform using RAG and AI Agent architecture, serving 50+ daily active users and reducing average health-query response time by 10%.",
      "Fine-tuned LLMs using HuggingFace and Unsloth on 280k+ proprietary health records, achieving 80% intent classification accuracy within the chatbot pipeline.",
      "Designed and optimized the vector search and embedding-retrieval pipeline, reducing retrieval latency from approximately 1 second to 150–250 ms.",
      "Built and deployed 3+ FastAPI microservices for chatbot orchestration, data ingestion, embedding processing, and scraping pipelines using Docker.",
      "Developed an on-premise LLM deployment architecture using Ollama, Docker, PostgreSQL, MongoDB, and internal embedding services for secure enterprise AI workflows.",
      "Built centralized embedding management and semantic-search capabilities using PostgreSQL with pgvector.",
      "Designed MongoDB replication and sharding architecture for scalable chatbot and internal service operations.",
      "Configured PostgreSQL replication and automated backup pipelines for PostgreSQL and MongoDB to improve system availability.",
      "Collaborated with product and engineering stakeholders to translate healthcare business requirements into LLM capabilities, chatbot flows, retrieval logic, and backend service integrations.",
    ],
  },
  {
    role: "Machine Learning Freelance",
    company: "Fastwork",
    period: "May 2024 - May 2025",
    highlights: [
      "Completed machine learning tasks for 7+ clients.",
      "Created a chatbot to recommend freelance projects using LangChain.",
      "Created an image-recognition model to detect acne types using TensorFlow.",
      "Created a dashboard to view company product sentiment using Streamlit.",
      "Built NLP models including Sentiment Analysis with Naive Bayes and custom text-embedding models using Gemini API, BERT, and Gensim.",
    ],
  },
  {
    role: "Software Developer",
    company: "Disi Training Center",
    period: "Feb 2023 - Aug 2024",
    highlights: [
      "Redesigned the main marketing website, contributing to a 10% increase in leads and traffic within three months.",
      "Built 10+ REST API endpoints for CRM-website integration, reducing manual invoice processing time by 60%.",
      "Developed CRM modules including sales dashboard, certificate generator, and QR credential used by 5+ internal staff.",
      "Automated application scheduling on the server, reducing downtime by 40%.",
      "Managed a MySQL database with 10+ relational tables supporting production applications.",
    ],
  },
  {
    role: "IT Support",
    company: "Disi Training Center",
    period: "Aug 2022 - Feb 2023",
    highlights: [
      "Managed MySQL databases and provided technical IT support for office operations.",
      "Developed a website chatbot and internal office-management application as self-initiated projects.",
      "Served as an online and offline training moderator and assisted walk-in website visitors.",
    ],
  },
]

const educations = [
  {
    school: "Pelita Bangsa University",
    major: "Bachelor of Information Technology · GPA 3.80",
    period: "Aug 2021 - Feb 2025",
    description:
      "Focused coursework in Machine Learning, AI, and software engineering while completing the degree alongside full-time professional work.",
  },
  {
    school: "SMKN 2 Cikarang Barat",
    major: "Multimedia",
    period: "Aug 2019 - Aug 2021",
    description:
      "Built a practical foundation in visual communication, digital media, and technology.",
  },
]

const certifications = [
  { title: "Machine Learning Specialization", id: "66XCHLZAAEMU", issued: "Apr 14, 2024" },
  { title: "Mathematics for Machine Learning and Data Science Specialization", id: "Q2GXP7YAEJAY", issued: "Mar 27, 2024" },
  { title: "TensorFlow Developer Professional Certificate", id: "NNFGJKM7SYGS", issued: "Apr 23, 2024" },
  { title: "TensorFlow: Data and Deployment Specialization", id: "DZ5QURDCK76L", issued: "May 6, 2024" },
  { title: "TensorFlow: Advanced Techniques Specialization", id: "KHN6QUWPE5MS", issued: "May 26, 2024" },
]

const projects = [
  {
    title: "Healthy Bot",
    type: "Open Project",
    visibility: "Public",
    href: "#",
    description:
      "Health-domain Q&A chatbot using RAG with FAISS/ChromaDB vector search and Gemini LLM for accurate, domain-constrained responses.",
    stack: ["Python", "LangChain", "Streamlit", "ChromaDB", "FAISS", "FastAPI", "Gemini API"],
  },
  {
    title: "Litfinder Book Recommendation",
    type: "Open Project",
    visibility: "Public",
    href: "#",
    description:
      "Hybrid book recommendation system combining content-based filtering with MiniLM embeddings and ChromaDB, plus collaborative filtering with RecommenderNet and cosine similarity.",
    stack: ["Python", "LangChain", "ChromaDB", "FastAPI", "TensorFlow", "PyTorch", "Scikit-learn", "Transformer"],
  },
  {
    title: "Healthcare Chatbot Service and Embedding Service",
    type: "Internal Project · Regene Genomics",
    visibility: "Internal",
    href: "#",
    description:
      "On-premise healthcare chatbot platform with LLM fine-tuning, RAG, embedding retrieval, centralized semantic search, and automated database reliability workflows.",
    stack: ["Python", "PostgreSQL", "MongoDB", "HuggingFace", "FastAPI", "Ollama", "PyTorch", "Docker"],
  },
  {
    title: "Subscription Service",
    type: "Internal Project · Regene Genomics",
    visibility: "Internal",
    href: "#",
    description:
      "Subscription management system covering configurable services, feature access, quota or unlimited plans, activations, cancellations, and scalable monetization workflows.",
    stack: ["Golang", "MongoDB", "Go Fiber", "Docker"],
  },
  {
    title: "Group and Community Management System",
    type: "Internal Project · Regene Genomics",
    visibility: "Internal",
    href: "#",
    description:
      "Group management platform where users can create, join, and update groups with member-only posts, likes, comments, sharing, and object storage integration.",
    stack: ["Golang", "MongoDB", "Go Fiber", "Docker", "Object Storage"],
  },
]

function parseFrontmatter(raw: string, slug: string): BlogPost {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  const data: Record<string, string> = {}
  const body = match?.[2]?.trim() ?? raw.trim()

  match?.[1].split(/\r?\n/).forEach((line) => {
    const separatorIndex = line.indexOf(":")

    if (separatorIndex === -1) {
      return
    }

    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim()
    data[key] = value.replace(/^["']|["']$/g, "")
  })

  const tags =
    data.tags
      ?.replace(/^\[|\]$/g, "")
      .split(",")
      .map((tag) => tag.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean) ?? []

  const wordCount = body.split(/\s+/).filter(Boolean).length
  const readingTime = `${Math.max(1, Math.ceil(wordCount / 180))} min read`

  return {
    slug,
    title: data.title ?? slug.replaceAll("-", " "),
    date: data.date ?? "2026-01-01",
    excerpt: data.excerpt ?? "",
    tags,
    readingTime,
    content: body,
  }
}

function getBlogPosts() {
  return Object.entries(markdownFiles)
    .map(([path, raw]) => {
      const slug = path.split("/").pop()?.replace(".md", "") ?? "post"
      return parseFrontmatter(raw, slug)
    })
    .sort(
      (a, b) => parseDateValue(b.date) - parseDateValue(a.date),
    )
}

function parseLearnLesson(raw: string, slug: string): LearnLesson {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  const data: Record<string, string> = {}
  const content = match?.[2]?.trim() ?? raw.trim()

  match?.[1].split(/\r?\n/).forEach((line) => {
    const separatorIndex = line.indexOf(":")
    if (separatorIndex === -1) return

    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim()
    data[key] = value.replace(/^["']|["']$/g, "")
  })

  const tags =
    data.tags
      ?.replace(/^\[|\]$/g, "")
      .split(",")
      .map((tag) => tag.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean) ?? []
  const wordCount = content.split(/\s+/).filter(Boolean).length

  return {
    slug,
    title: data.title ?? slug.replaceAll("-", " "),
    excerpt: data.excerpt ?? "",
    tags,
    order: Number(data.order) || 999,
    category: data.category ?? "Start Here",
    level: data.level ?? "AI Learning Path",
    readingTime: `${Math.max(1, Math.ceil(wordCount / 180))} min read`,
    content,
  }
}

function getLearnLessons() {
  return Object.entries(learnMarkdownFiles)
    .map(([path, raw]) => {
      const slug = path.split("/").pop()?.replace(".md", "") ?? "lesson"
      return parseLearnLesson(raw, slug)
    })
}

function navigateTo(path: string) {
  window.history.pushState({}, "", path)
  window.dispatchEvent(new PopStateEvent("popstate"))
  window.scrollTo({ top: 0, behavior: "smooth" })
}

function AppLink({
  href,
  children,
  className,
  onNavigate,
}: {
  href: string
  children: ReactNode
  className?: string
  onNavigate?: () => void
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return
        }

        event.preventDefault()
        navigateTo(href)
        onNavigate?.()
      }}
    >
      {children}
    </a>
  )
}

function SectionHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description?: string
}) {
  return (
    <div className="mx-auto mb-10 max-w-3xl text-center">
      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
        {eyebrow}
      </p>
      <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-4 text-base leading-7 text-zinc-400">{description}</p>
      ) : null}
    </div>
  )
}

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M12 2C6.48 2 2 6.58 2 12.22c0 4.52 2.87 8.35 6.84 9.7.5.09.68-.22.68-.49 0-.24-.01-1.04-.01-1.89-2.78.62-3.37-1.22-3.37-1.22-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.92c.85 0 1.7.12 2.5.34 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.81 0 .27.18.59.69.49A10.16 10.16 0 0 0 22 12.22C22 6.58 17.52 2 12 2Z" />
    </svg>
  )
}

function LinkedinIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M5.37 3.5a2.38 2.38 0 1 1 0 4.75 2.38 2.38 0 0 1 0-4.75ZM3.46 9.48h3.82V20.5H3.46V9.48Zm6.11 0h3.66v1.51h.05c.51-.96 1.75-1.98 3.61-1.98 3.86 0 4.57 2.54 4.57 5.85v5.64h-3.82v-5c0-1.19-.02-2.73-1.66-2.73-1.67 0-1.93 1.3-1.93 2.65v5.08H9.57V9.48Z" />
    </svg>
  )
}

function WhatsappIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M12.04 2a9.82 9.82 0 0 0-8.35 15L2.5 21.5l4.61-1.17A9.96 9.96 0 0 0 12.04 21 9.58 9.58 0 0 0 22 11.5 9.58 9.58 0 0 0 12.04 2Zm0 17.36a8.22 8.22 0 0 1-4.19-1.14l-.3-.18-2.73.69.72-2.61-.2-.32a8.16 8.16 0 1 1 6.7 3.56Zm4.5-6.1c-.25-.12-1.47-.71-1.7-.8-.23-.08-.39-.12-.56.12-.16.24-.64.8-.78.96-.15.16-.29.18-.54.06-.25-.12-1.05-.38-2-1.21-.74-.64-1.24-1.43-1.38-1.67-.15-.24-.02-.37.11-.49.11-.11.25-.28.37-.42.12-.14.16-.24.25-.4.08-.16.04-.3-.02-.42-.06-.12-.56-1.32-.76-1.81-.2-.47-.41-.41-.56-.42h-.47c-.16 0-.43.06-.66.3-.23.24-.86.82-.86 2s.88 2.32 1 2.48c.12.16 1.73 2.59 4.2 3.63.59.25 1.05.4 1.41.51.59.18 1.13.16 1.55.1.47-.07 1.47-.59 1.68-1.16.21-.57.21-1.06.15-1.16-.06-.1-.23-.16-.48-.28Z" />
    </svg>
  )
}

type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "code"; language: string; code: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; text: string }

function MarkdownContent({ content }: { content: string }) {
  const blocks = parseMarkdownBlocks(content)
  const [copiedCodeBlock, setCopiedCodeBlock] = useState<number | null>(null)

  async function copyCodeBlock(code: string, index: number) {
    await navigator.clipboard.writeText(code)
    setCopiedCodeBlock(index)
    window.setTimeout(() => setCopiedCodeBlock(null), 1600)
  }

  return (
    <div className="space-y-6 text-zinc-300">
      {blocks.map((block, index) => {
        if (block.type === "heading" && block.level === 3) {
          return (
            <h3 key={index} className="pt-4 text-2xl font-semibold text-white">
              {renderInline(block.text)}
            </h3>
          )
        }

        if (block.type === "heading" && block.level === 2) {
          return (
            <h2 key={index} className="pt-6 text-3xl font-semibold text-white">
              {renderInline(block.text)}
            </h2>
          )
        }

        if (block.type === "heading" && block.level === 1) {
          return (
            <h1 key={index} className="text-4xl font-semibold text-white">
              {renderInline(block.text)}
            </h1>
          )
        }

        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul"
          const markerClassName = block.ordered ? "list-decimal" : "list-disc"

          return (
            <ListTag key={index} className="space-y-3 pl-5">
              {block.items.map((item, itemIndex) => (
                <li key={`${itemIndex}-${item}`} className={`${markerClassName} leading-8 marker:text-cyan-300`}>
                  {renderInline(item)}
                </li>
              ))}
            </ListTag>
          )
        }

        if (block.type === "code") {
          return (
            <div key={index} className="relative rounded-xl border border-white/10 bg-black/40">
              <button
                type="button"
                className="absolute right-3 top-3 inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/10 text-zinc-300 transition hover:bg-white/15 hover:text-white"
                aria-label="Copy code"
                title="Copy code"
                onClick={() => void copyCodeBlock(block.code, index)}
              >
                {copiedCodeBlock === index ? (
                  <Check className="size-4 text-emerald-300" />
                ) : (
                  <Copy className="size-4" />
                )}
              </button>
              <pre className="overflow-x-auto p-5 pr-16 text-sm leading-7 text-zinc-200">
                <code className={`language-${block.language || "text"}`}>{block.code}</code>
              </pre>
            </div>
          )
        }

        if (block.type === "table") {
          return (
            <div key={index} className="overflow-x-auto rounded-xl border border-white/10">
              <table className="min-w-full border-collapse text-left text-sm">
                <thead className="bg-white/10 text-cyan-100">
                  <tr>
                    {block.headers.map((header) => (
                      <th key={header} className="border-b border-white/10 px-4 py-3 font-semibold">
                        {renderInline(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="bg-black/20">
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="px-4 py-3 leading-7 text-zinc-300">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }

        return (
          <p key={index} className="text-lg leading-9">
            {renderInline(block.text)}
          </p>
        )
      })}
    </div>
  )
}

function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n")
  const blocks: MarkdownBlock[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    const trimmed = line.trim()

    if (!trimmed) {
      index += 1
      continue
    }

    const codeFenceMatch = trimmed.match(/^```(\w*)$/)
    if (codeFenceMatch) {
      const codeLines: string[] = []
      index += 1

      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index])
        index += 1
      }

      if (index < lines.length) {
        index += 1
      }

      blocks.push({
        type: "code",
        language: codeFenceMatch[1],
        code: codeLines.join("\n"),
      })
      continue
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length as 1 | 2 | 3,
        text: headingMatch[2],
      })
      index += 1
      continue
    }

    if (isMarkdownTableStart(lines, index)) {
      const tableLines: string[] = []

      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        tableLines.push(lines[index])
        index += 1
      }

      const [headerLine, , ...rowLines] = tableLines
      blocks.push({
        type: "table",
        headers: splitTableRow(headerLine),
        rows: rowLines.map(splitTableRow),
      })
      continue
    }

    if (isUnorderedListItem(trimmed)) {
      const items: string[] = []

      while (index < lines.length && isUnorderedListItem(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^-\s+/, ""))
        index += 1
      }

      blocks.push({ type: "list", ordered: false, items })
      continue
    }

    if (isOrderedListItem(trimmed)) {
      const items: string[] = []

      while (index < lines.length && isOrderedListItem(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ""))
        index += 1
      }

      blocks.push({ type: "list", ordered: true, items })
      continue
    }

    const paragraphLines: string[] = []

    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].trim().startsWith("```") &&
      !lines[index].trim().match(/^(#{1,3})\s+/) &&
      !isUnorderedListItem(lines[index].trim()) &&
      !isOrderedListItem(lines[index].trim()) &&
      !isMarkdownTableStart(lines, index)
    ) {
      paragraphLines.push(lines[index].trim())
      index += 1
    }

    blocks.push({
      type: "paragraph",
      text: paragraphLines.join(" "),
    })
  }

  return blocks
}

function isUnorderedListItem(line: string) {
  return /^-\s+/.test(line)
}

function isOrderedListItem(line: string) {
  return /^\d+\.\s+/.test(line)
}

function isMarkdownTableStart(lines: string[], index: number) {
  return Boolean(
    lines[index]?.includes("|") &&
      lines[index + 1]
        ?.trim()
        .split("|")
        .filter(Boolean)
        .every((cell) => /^:?-{3,}:?$/.test(cell.trim())),
  )
}

function splitTableRow(row: string) {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim())
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g)

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={index}
          className="rounded-md border border-white/10 bg-white/10 px-1.5 py-0.5 text-sm text-cyan-100"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)

    if (linkMatch) {
      return (
        <a
          key={index}
          href={linkMatch[2]}
          className="font-medium text-cyan-200 underline underline-offset-4"
          target={linkMatch[2].startsWith("http") ? "_blank" : undefined}
          rel={linkMatch[2].startsWith("http") ? "noreferrer" : undefined}
        >
          {linkMatch[1]}
        </a>
      )
    }

    return part
  })
}

function Layout({ path, children }: { path: string; children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [miniAppMenuOpen, setMiniAppMenuOpen] = useState(false)

  return (
    <main className={`min-h-screen w-full bg-[#07090f] pt-16 text-zinc-100 ${path === "/mini-app/openapi-viewer" ? "overflow-x-clip" : "overflow-x-hidden"}`}>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07090f]/85 backdrop-blur-xl">
        <nav className="mx-auto flex w-full max-w-6xl flex-col px-5 py-3 md:h-16 md:flex-row md:items-center md:justify-between md:py-0">
          <div className="flex w-full items-center justify-between md:w-auto">
            <AppLink
              href="/"
              className="min-w-0 truncate font-semibold"
              onNavigate={() => setMobileMenuOpen(false)}
            >
              <span>Gufranaka Samudra</span>
            </AppLink>
            <Button
              variant="outline"
              size="icon"
              className="cursor-pointer rounded-lg border-white/20 bg-white/10 text-white transition duration-200 hover:-translate-y-0.5 hover:bg-white/15 active:translate-y-0 md:hidden"
              aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>

          <div className="hidden items-center justify-center gap-1 rounded-full border border-white/10 bg-white/10 p-1 shadow-sm md:flex">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? path === "/"
                  : path.startsWith(item.href)

              return (
                <AppLink
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-white text-zinc-950"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </AppLink>
              )
            })}
            <div
              className="relative"
              onMouseEnter={() => setMiniAppMenuOpen(true)}
              onMouseLeave={() => setMiniAppMenuOpen(false)}
            >
              <button
                type="button"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                  path.startsWith("/mini-app")
                    ? "bg-white text-zinc-950"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
                aria-haspopup="true"
                aria-expanded={miniAppMenuOpen}
                onClick={() => setMiniAppMenuOpen(true)}
              >
                Mini App
                <ChevronDown className={`size-4 transition-transform ${miniAppMenuOpen ? "rotate-180" : ""}`} />
              </button>
              {miniAppMenuOpen ? (
                <div className="absolute right-0 top-full z-50 w-56 pt-2">
                  <div className="rounded-xl border border-white/10 bg-[#0d111a] p-2 shadow-2xl shadow-black/40">
                    {miniAppItems.map((item) => {
                      const Icon = item.icon
                      return (
                        <AppLink
                          key={item.href}
                          href={item.href}
                          onNavigate={() => setMiniAppMenuOpen(false)}
                          className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
                            path === item.href
                              ? "bg-white text-zinc-950"
                              : "text-zinc-300 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <Icon className="size-4" />
                          {item.label}
                        </AppLink>
                      )
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="hidden flex-col items-end gap-1 md:flex">
            <Button asChild className="cursor-pointer rounded-lg bg-white text-zinc-950 transition duration-200 hover:-translate-y-0.5 hover:!bg-white hover:!text-zinc-950 active:translate-y-0">
              <a href="https://wa.me/6287887540344"
                target="_blank"
                rel="noopener noreferrer">
                <WhatsappIcon className="size-4" />
                Contact
              </a>
            </Button>
            <a
              href="mailto:gufron@agufsamudra.my.id"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-white"
            >
              <Mail className="size-3.5" />
              gufron@agufsamudra.my.id
            </a>
          </div>

          {mobileMenuOpen ? (
            <div className="mt-3 rounded-xl border border-white/10 bg-[#0d111a] p-2 shadow-2xl shadow-black/40 md:hidden">
              <div className="grid gap-1">
                {navItems.map((item) => {
                  const active =
                    item.href === "/"
                      ? path === "/"
                      : path.startsWith(item.href)

                  return (
                    <AppLink
                      key={item.href}
                      href={item.href}
                      onNavigate={() => setMobileMenuOpen(false)}
                      className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? "bg-white text-zinc-950"
                          : "text-zinc-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </AppLink>
                  )
                })}
                <button
                  type="button"
                  aria-expanded={miniAppMenuOpen}
                  onClick={() => setMiniAppMenuOpen((open) => !open)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                    path.startsWith("/mini-app")
                      ? "bg-white text-zinc-950"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  Mini App
                  <ChevronDown className={`size-4 transition-transform ${miniAppMenuOpen ? "rotate-180" : ""}`} />
                </button>
                {miniAppMenuOpen ? (
                  <div className="ml-3 grid gap-1 border-l border-white/10 pl-2">
                    {miniAppItems.map((item) => {
                      const Icon = item.icon
                      return (
                        <AppLink
                          key={item.href}
                          href={item.href}
                          onNavigate={() => {
                            setMobileMenuOpen(false)
                            setMiniAppMenuOpen(false)
                          }}
                          className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
                            path === item.href
                              ? "bg-white text-zinc-950"
                              : "text-zinc-300 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <Icon className="size-4" />
                          {item.label}
                        </AppLink>
                      )
                    })}
                  </div>
                ) : null}
                <a
                  href="mailto:gufron@agufsamudra.my.id"
                  className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10 hover:text-white"
                >
                  <Mail className="size-4" />
                  gufron@agufsamudra.my.id
                </a>
              </div>
            </div>
          ) : null}
        </nav>
      </header>
      {children}
      <footer className="border-t border-white/10 bg-[#07090f] px-5 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.2fr_0.7fr_0.8fr_1fr]">
            <div>
              <AppLink href="/" className="inline-flex text-lg font-semibold text-white">
                Gufranaka Samudra
              </AppLink>
              <p className="mt-4 max-w-md leading-7 text-zinc-400">
                AI/ML Engineer focused on LLM systems, RAG pipelines, backend
                services, and practical production-ready machine learning.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-300">
                Navigation
              </h3>
              <div className="mt-4 grid gap-3 text-sm text-zinc-400">
                {navItems.map((item) => (
                  <AppLink
                    key={item.href}
                    href={item.href}
                    className="w-fit transition hover:text-white"
                  >
                    {item.label}
                  </AppLink>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-300">
                Connect
              </h3>
              <div className="mt-4 flex items-center gap-3">
                <a
                  href="https://github.com/"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="GitHub"
                  className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-zinc-300 transition duration-200 hover:-translate-y-0.5 hover:!border-white/15 hover:!bg-white/10 hover:!text-zinc-300 active:translate-y-0"
                >
                  <GithubIcon className="size-4" />
                </a>
                <a
                  href="https://www.linkedin.com/"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="LinkedIn"
                  className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-zinc-300 transition duration-200 hover:-translate-y-0.5 hover:!border-white/15 hover:!bg-white/10 hover:!text-zinc-300 active:translate-y-0"
                >
                  <LinkedinIcon className="size-4" />
                </a>
                <a
                  href="https://wa.me/6287887540344"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="WhatsApp"
                  className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-zinc-300 transition duration-200 hover:-translate-y-0.5 hover:!border-white/15 hover:!bg-white/10 hover:!text-zinc-300 active:translate-y-0"
                >
                  <WhatsappIcon className="size-4" />
                </a>
              </div>
              <a
                href="mailto:gufron@agufsamudra.my.id"
                className="mt-4 inline-flex items-center gap-2 text-sm text-zinc-300 transition hover:text-white"
              >
                <Mail className="size-4 text-cyan-300" />
                gufron@agufsamudra.my.id
              </a>
              <p className="mt-4 text-sm leading-6 text-zinc-400">
                Available for backend, AI, ML, DevOps, and software development
                collaborations.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-300">
                Legal Avelenne
              </h3>
              <div className="mt-4 grid gap-3 text-sm text-zinc-400">
                <AppLink href="/avelenne/privacy-policy" className="w-fit transition hover:text-white">Kebijakan Privasi</AppLink>
                <AppLink href="/avelenne/terms-of-service" className="w-fit transition hover:text-white">Ketentuan Layanan</AppLink>
                <AppLink href="/avelenne/data-deletion" className="w-fit transition hover:text-white">Penghapusan Data</AppLink>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 text-sm text-zinc-500">
            <p>© 2026 Gufranaka Samudra. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </main>
  )
}

function HomePage({ latestPosts }: { latestPosts: BlogPost[] }) {
  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-5 md:py-24">
        <div className="grid items-center gap-12 md:grid-cols-[0.9fr_1.1fr]">
          <div className="relative mx-auto w-full max-w-[min(100%,22rem)] sm:max-w-sm">
            <div className="absolute inset-0 translate-x-2 translate-y-3 rounded-2xl bg-cyan-300 sm:translate-x-4 sm:translate-y-4" />
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl shadow-cyan-950/40">
              <img
                src={heroImg}
                alt="Foto profil Gufra"
                className="aspect-[4/5] w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 left-4 right-4 rounded-xl border border-white/15 bg-white p-4 text-zinc-950 shadow-xl shadow-black/40 sm:left-6 sm:right-6">
              <div className="flex items-center gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Available for projects</p>
                  <p className="text-sm leading-5 text-zinc-500">
                    Backend, AI, ML, DevOps, Software Development
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto w-full min-w-0 max-w-3xl pt-8 text-left md:mx-0 md:pt-0">
            <div className="mb-6 inline-flex max-w-full items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-sm font-medium text-cyan-100 sm:px-4">
              <MapPin className="size-4" />
              <span className="truncate">Indonesia based developer</span>
            </div>
            <h1 className="max-w-full break-words text-[2.4rem] font-semibold leading-tight tracking-tight text-white min-[380px]:text-4xl sm:text-5xl md:text-6xl lg:whitespace-nowrap lg:text-[4.25rem]">
              Gufranaka Samudra
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-zinc-400 sm:text-lg md:mt-5 md:text-xl md:leading-9">
              AI/ML Engineer with 3+ years of experience across AI Engineering, Machine Learning, LLM-based chatbot systems, and Backend Development. Experienced in fine-tuning LLMs, building RAG pipelines, developing domain-specific medical Q&A systems, optimizing vector search latency, and deploying production-ready AI services.
            </p>
            <div className="mt-10 flex flex-col items-start gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-12 cursor-pointer rounded-lg bg-white px-4 text-base text-zinc-950 transition duration-200 hover:-translate-y-0.5 hover:!bg-white hover:!text-zinc-950 active:translate-y-0"
              >
                <AppLink href="/project">
                  Lihat Project
                  <ArrowUpRight className="size-4" />
                </AppLink>
              </Button>
              <Button
                asChild
                size="lg"
                className="h-12 cursor-pointer rounded-lg bg-white px-4 text-base text-zinc-950 transition duration-200 hover:-translate-y-0.5 hover:!bg-white hover:!text-zinc-950 active:translate-y-0"
              >
                <AppLink href="/mini-app/resume-generator">
                  Resume Generator
                  <FileText className="size-4" />
                </AppLink>
              </Button>
            </div>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://github.com/AgufSamudra"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-zinc-300 transition duration-200 hover:-translate-y-0.5 hover:!border-white/15 hover:!bg-white/10 hover:!text-zinc-300 active:translate-y-0"
              >
                <GithubIcon className="size-4" />
              </a>
              <a
                href="https://www.linkedin.com/in/gufranaka-samudra/"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-zinc-300 transition duration-200 hover:-translate-y-0.5 hover:!border-white/15 hover:!bg-white/10 hover:!text-zinc-300 active:translate-y-0"
              >
                <LinkedinIcon className="size-4" />
              </a>
            </div>

            {/* <div className="mt-12 grid max-w-3xl gap-3 sm:mt-14 sm:grid-cols-3 sm:gap-4">
              {["Python", "Go", "TypeScript", "Docker"].map((skill) => (
                <div
                  key={skill}
                  className="flex h-14 items-center rounded-xl border border-white/10 bg-white/10 px-4 text-base font-semibold text-zinc-100 sm:h-16 sm:px-5"
                >
                  {skill}
                </div>
              ))}
            </div> */}
          </div>
        </div>
      </section>

      <ExperienceSection />
      <EducationSection />
      <CertificationSection />
      <ProjectSection />
      <LatestBlogSection posts={latestPosts} />
    </>
  )
}

function ExperienceSection() {
  return (
    <section id="experience" className="border-y border-white/10 bg-white px-5 py-20 text-zinc-950">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-10 max-w-3xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-700">
            Experience
          </p>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Work Experience
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {experiences.map((item) => (
            <article
              key={`${item.role}-${item.company}`}
              className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 shadow-sm"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <span className="flex size-11 items-center justify-center rounded-lg bg-zinc-950 text-white">
                  <BriefcaseBusiness className="size-5" />
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm text-zinc-500">
                  <CalendarDays className="size-4" />
                  {item.period}
                </span>
              </div>
              <h3 className="text-xl font-semibold">{item.role}</h3>
              <p className="mt-1 font-medium text-cyan-700">{item.company}</p>
              <ul className="mt-5 space-y-3 border-t border-zinc-200 pt-5 text-sm leading-6 text-zinc-600">
                {item.highlights.map((highlight) => (
                  <li key={highlight} className="flex gap-3">
                    <Check className="mt-0.5 size-4 shrink-0 text-cyan-700" />
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function EducationSection() {
  return (
    <section className="px-5 py-20">
      <div className="mx-auto max-w-3xl">
        <SectionHeader eyebrow="Education" title="Educational Background" />
        <div className="space-y-4">
          {educations.map((item) => (
            <article
              key={item.school}
              className="rounded-xl border border-white/10 bg-white/10 p-6"
            >
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-white text-zinc-950">
                  <GraduationCap className="size-6" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-white">{item.school}</h3>
                  <p className="mt-1 font-medium text-zinc-200">{item.major}</p>
                  <p className="mt-1 text-sm text-zinc-500">{item.period}</p>
                  <p className="mt-4 leading-7 text-zinc-400">
                    {item.description}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function CertificationSection() {
  return (
    <section className="border-y border-white/10 bg-[#0d111a] px-5 py-20 text-white">
      <div className="mx-auto max-w-6xl">
        <SectionHeader eyebrow="Certification" title="Professional Certificates & Specializations" />
        <div className="flex flex-wrap justify-center gap-6">
          {certifications.map((item) => (
            <a
              key={item.id}
              href={`https://www.coursera.org/account/accomplishments/specialization/${item.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex w-full max-w-md flex-col rounded-2xl border border-white/10 bg-white/5 p-3 transition hover:border-cyan-300/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 sm:w-[calc(50%-0.75rem)] lg:w-[calc((100%-3rem)/3)]"
            >
              <img
                src={`/certificates/${item.id}.jpg`}
                alt=""
                loading="lazy"
                className="aspect-[22/17] w-full rounded-lg bg-white object-contain"
              />
              <div className="flex flex-1 flex-col px-2 pb-2 pt-5">
                <h3 className="mb-5 text-lg font-semibold leading-snug">{item.title}</h3>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-4 text-sm">
                  <span className="text-zinc-400">{item.issued}</span>
                  <span className="flex items-center gap-1 font-medium text-cyan-300 group-hover:underline">
                    View on Coursera <ArrowUpRight className="size-4" />
                  </span>
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

function ProjectSection() {
  return (
    <section id="project" className="px-5 py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHeader
          eyebrow="Project"
          title="Selected Project"
        />
        <div className="grid gap-5 md:grid-cols-3">
          {projects.map((project) => {
            const isExternalProject = project.href.startsWith("http")

            return (
              <a
                key={project.title}
                href={project.href}
                target={isExternalProject ? "_blank" : undefined}
                rel={isExternalProject ? "noreferrer" : undefined}
                className="group block h-full cursor-pointer rounded-xl border border-white/10 bg-white/10 p-6 transition duration-200 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.13] hover:shadow-xl hover:shadow-black/30"
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                    return
                  }

                  if (project.href === "#") {
                    event.preventDefault()
                    window.scrollTo({ top: 0, behavior: "smooth" })
                    return
                  }

                  if (project.href.startsWith("/")) {
                    event.preventDefault()
                    navigateTo(project.href)
                  }
                }}
              >
              <div className="mb-8 flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-cyan-300/10 px-3 py-1 text-sm font-medium text-cyan-100 transition group-hover:bg-cyan-300/15">
                    {project.type}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                      project.visibility === "Public"
                        ? "bg-blue-400/15 text-blue-100 group-hover:bg-blue-400/20"
                        : "bg-red-400/15 text-red-100 group-hover:bg-red-400/20"
                    }`}
                  >
                    {project.visibility}
                  </span>
                </div>
                <ArrowUpRight className="size-5 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-100" />
              </div>
              <h3 className="text-xl font-semibold text-white">
                {project.title}
              </h3>
              <p className="mt-4 min-h-24 leading-7 text-zinc-400">
                {project.description}
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {project.stack.map((stack) => (
                  <span
                    key={stack}
                    className="rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-400 transition group-hover:border-white/20"
                  >
                    {stack}
                  </span>
                ))}
              </div>
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function LatestBlogSection({ posts }: { posts: BlogPost[] }) {
  return (
    <section className="border-t border-white/10 bg-white px-5 py-20 text-zinc-950">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-700">
              Blog
            </p>
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Baca blog terbaru!
            </h2>
          </div>
          <Button asChild variant="outline" className="w-fit cursor-pointer rounded-lg transition duration-200 hover:-translate-y-0.5 active:translate-y-0">
            <AppLink href="/blog">
              Lihat semua
              <ArrowUpRight className="size-4" />
            </AppLink>
          </Button>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {posts.slice(0, 2).map((post) => (
            <BlogCard key={post.slug} post={post} light />
          ))}
        </div>
      </div>
    </section>
  )
}

function BlogCard({ post, light = false }: { post: BlogPost; light?: boolean }) {
  return (
    <article
      className={
        light
          ? "group rounded-xl border border-zinc-200 bg-zinc-50 p-6 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-zinc-200"
          : "group rounded-xl border border-white/10 bg-white/10 p-6 transition duration-200 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.13] hover:shadow-xl hover:shadow-black/30"
      }
    >
      <div
        className={`mb-5 flex flex-wrap items-center gap-3 text-sm font-medium transition ${
          light ? "text-cyan-700" : "text-cyan-200"
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <BookOpen className="size-4" />
          {formatDate(post.date)}
        </span>
        <span className="inline-flex items-center gap-2">
          <Clock3 className="size-4" />
          {post.readingTime}
        </span>
      </div>
      <h3
        className={`text-2xl font-semibold tracking-tight ${
          light ? "text-zinc-950" : "text-white"
        }`}
      >
        {post.title}
      </h3>
      <p className={`mt-4 leading-7 ${light ? "text-zinc-600" : "text-zinc-400"}`}>
        {post.excerpt}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {post.tags.map((tag) => (
          <span
            key={tag}
            className={
              light
                ? "rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-500"
                : "rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-400 transition group-hover:border-white/20"
            }
          >
            {tag}
          </span>
        ))}
      </div>
      <Button
        asChild
        variant={light ? "ghost" : "outline"}
        className={`mt-6 cursor-pointer rounded-lg transition duration-200 hover:-translate-y-0.5 active:translate-y-0 ${light ? "px-0 hover:bg-transparent" : "border-white/20 bg-transparent text-white hover:!border-white/20 hover:!bg-transparent hover:!text-white"}`}
      >
        <AppLink href={`/blog/${post.slug}`}>
          Baca tulisan
          <ArrowUpRight className="size-4" />
        </AppLink>
      </Button>
    </article>
  )
}

function BlogPage({ posts }: { posts: BlogPost[] }) {
  const [query, setQuery] = useState("")
  const normalizedQuery = query.trim().toLowerCase()
  const filteredPosts = useMemo(() => {
    if (!normalizedQuery) {
      return posts
    }

    return posts.filter((post) =>
      [post.title, post.excerpt].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      ),
    )
  }, [normalizedQuery, posts])

  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-16 md:py-24">
      <div className="mb-12 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] md:items-end">
        <div className="max-w-3xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
            Blog
          </p>
          <h1 className="text-5xl font-semibold tracking-tight text-white md:text-7xl">
            Baca Blog Terbaru
          </h1>
        </div>
        <label className="relative block">
          <span className="sr-only">Cari blog</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari berdasarkan title atau excerpt..."
            className="h-13 w-full rounded-xl border border-white/10 bg-white/10 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-cyan-300/60 focus:bg-white/[0.13]"
          />
        </label>
      </div>
      {filteredPosts.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredPosts.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-white/10 p-8 text-center">
          <p className="text-lg font-medium text-white">Blog tidak ditemukan.</p>
          <p className="mt-2 text-zinc-400">
            Coba gunakan kata kunci lain dari judul atau excerpt.
          </p>
        </div>
      )}
    </section>
  )
}

function BlogPostPage({ post }: { post?: BlogPost }) {
  if (!post) {
    return (
      <section className="mx-auto w-full max-w-3xl px-5 py-24">
        <h1 className="text-4xl font-semibold text-white">Blog tidak ditemukan.</h1>
        <p className="mt-4 text-zinc-400">
          File Markdown untuk slug ini belum ada di `src/content/blog`.
        </p>
        <Button asChild className="mt-8 cursor-pointer rounded-lg bg-white text-zinc-950 transition duration-200 hover:-translate-y-0.5 hover:!bg-white hover:!text-zinc-950 active:translate-y-0">
          <AppLink href="/blog">
            <ArrowLeft className="size-4" />
            Kembali ke Blog
          </AppLink>
        </Button>
      </section>
    )
  }

  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-16 md:py-24">
      <Button
        asChild
        variant="outline"
        className="mb-10 cursor-pointer rounded-lg border-white/20 bg-transparent text-white transition duration-200 hover:-translate-y-0.5 hover:!border-white/20 hover:!bg-transparent hover:!text-white active:translate-y-0"
      >
        <AppLink href="/blog">
          <ArrowLeft className="size-4" />
          Semua Blog
        </AppLink>
      </Button>
      <div className="mb-10">
        <div className="mb-5 flex flex-wrap items-center gap-3 text-sm font-medium text-cyan-200">
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="size-4" />
            {formatDate(post.date)}
          </span>
          <span className="inline-flex items-center gap-2">
            <Clock3 className="size-4" />
            {post.readingTime}
          </span>
        </div>
        <h1 className="text-5xl font-semibold tracking-tight text-white md:text-6xl">
          {post.title}
        </h1>
        <p className="mt-6 text-xl leading-8 text-zinc-400">{post.excerpt}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-lg border border-white/10 bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-300"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
      <MarkdownContent content={post.content} />
    </article>
  )
}

function LearnAIPage({ lessons }: { lessons: LearnLesson[] }) {
  return (
    <section className="mx-auto w-full max-w-5xl px-5 py-16 md:py-24">
      <div className="max-w-3xl">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
          Learn AI
        </p>
        <h1 className="text-5xl font-semibold tracking-tight text-white md:text-7xl">
          Belajar AI, satu langkah demi satu langkah.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-zinc-400">
          Jalur belajar sederhana untuk memahami fondasi AI hingga penerapannya. Mulai dari materi pertama dan lanjutkan sesuai urutan.
        </p>
      </div>

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {learnCategories.map((category, index) => {
          const total = lessons.filter((lesson) => lesson.category === category.name).length
          return (
            <AppLink key={category.slug} href={`/learn-ai/${category.slug}`} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] p-6 transition hover:-translate-y-1 hover:border-cyan-300/45 hover:bg-white/10">
              <span className="flex size-12 items-center justify-center rounded-xl bg-white text-lg font-semibold text-zinc-950">0{index + 1}</span>
              <h2 className="mt-10 text-2xl font-semibold text-white transition group-hover:text-cyan-100">{category.name}</h2>
              <p className="mt-3 min-h-20 leading-7 text-zinc-400">{category.description}</p>
              <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-4 text-sm text-cyan-200"><span>{total} materi</span><ArrowUpRight className="size-5 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div>
            </AppLink>
          )
        })}
      </div>
    </section>
  )
}

function LearnCategoryPage({ category, lessons }: { category?: (typeof learnCategories)[number]; lessons: LearnLesson[] }) {
  if (!category) return null
  const categoryLessons = lessons.filter((lesson) => lesson.category === category.name).sort((a, b) => a.order - b.order)
  return (
    <section className="mx-auto w-full max-w-4xl px-5 py-16 md:py-24">
      <Button asChild variant="outline" className="mb-10 cursor-pointer rounded-lg border-white/20 bg-transparent text-white hover:!border-white/20 hover:!bg-transparent hover:!text-white"><AppLink href="/learn-ai"><ArrowLeft className="size-4" />Semua Kategori</AppLink></Button>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">Learn AI · Category</p>
      <h1 className="mt-3 text-5xl font-semibold tracking-tight text-white md:text-6xl">{category.name}</h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-zinc-400">{category.description} Selesaikan materi secara berurutan untuk membangun pemahaman yang bertahap.</p>
      <div className="relative mt-12 space-y-4 before:absolute before:bottom-8 before:left-5 before:top-8 before:w-px before:bg-white/10">
        {categoryLessons.map((lesson, index) => (
          <AppLink key={lesson.slug} href={`/learn-ai/${category.slug}/${lesson.slug}`} className="group relative flex gap-5 rounded-2xl border border-white/10 bg-white/[0.06] p-5 transition hover:-translate-y-1 hover:border-cyan-300/40 hover:bg-white/10">
            <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#07090f] text-sm font-semibold text-cyan-200">{String(index + 1).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 text-xs font-medium"><span className="rounded-full bg-white/10 px-2.5 py-1 text-zinc-300">{lesson.level}</span><span className="text-zinc-500">{lesson.readingTime}</span></div><h2 className="mt-3 text-xl font-semibold text-white transition group-hover:text-cyan-100">{lesson.title}</h2><p className="mt-2 leading-7 text-zinc-400">{lesson.excerpt}</p></div>
            <ArrowUpRight className="mt-1 size-5 shrink-0 text-zinc-500 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cyan-100" />
          </AppLink>
        ))}
      </div>
    </section>
  )
}

function LearnLessonPage({ lesson, lessons, category }: { lesson?: LearnLesson; lessons: LearnLesson[]; category?: (typeof learnCategories)[number] }) {
  if (!lesson) {
    return (
      <section className="mx-auto w-full max-w-3xl px-5 py-24">
        <h1 className="text-4xl font-semibold text-white">Materi tidak ditemukan.</h1>
        <Button asChild className="mt-8 cursor-pointer rounded-lg bg-white text-zinc-950">
          <AppLink href="/learn-ai"><ArrowLeft className="size-4" />Kembali ke Learn AI</AppLink>
        </Button>
      </section>
    )
  }

  const categoryLessons = lessons.filter((item) => item.category === lesson.category).sort((a, b) => a.order - b.order)
  const currentIndex = categoryLessons.findIndex((item) => item.slug === lesson.slug)
  const previousLesson = categoryLessons[currentIndex - 1]
  const nextLesson = categoryLessons[currentIndex + 1]
  const categoryHref = category ? `/learn-ai/${category.slug}` : "/learn-ai"

  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-16 md:py-24">
      <Button asChild variant="outline" className="mb-10 cursor-pointer rounded-lg border-white/20 bg-transparent text-white hover:!border-white/20 hover:!bg-transparent hover:!text-white">
        <AppLink href={categoryHref}><ArrowLeft className="size-4" />Semua Materi</AppLink>
      </Button>
      <div className="mb-10 border-b border-white/10 pb-10">
        <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-cyan-200">
          <span className="inline-flex items-center gap-2"><BookOpen className="size-4" />Materi {currentIndex + 1} dari {categoryLessons.length}</span>
          <span className="text-zinc-500">{lesson.level} · {lesson.readingTime}</span>
        </div>
        <h1 className="mt-5 text-5xl font-semibold tracking-tight text-white md:text-6xl">{lesson.title}</h1>
        <p className="mt-6 text-xl leading-8 text-zinc-400">{lesson.excerpt}</p>
      </div>
      <MarkdownContent content={lesson.content} />
      <nav className="mt-14 grid gap-4 border-t border-white/10 pt-8 sm:grid-cols-2" aria-label="Navigasi materi">
        {previousLesson ? <AppLink href={`/learn-ai/${category?.slug}/${previousLesson.slug}`} className="rounded-xl border border-white/10 p-4 text-zinc-300 transition hover:border-white/25 hover:bg-white/10"><span className="text-xs text-zinc-500">Sebelumnya</span><span className="mt-1 block font-semibold text-white">{previousLesson.title}</span></AppLink> : <div />}
        {nextLesson ? <AppLink href={`/learn-ai/${category?.slug}/${nextLesson.slug}`} className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 p-4 text-right text-cyan-100 transition hover:bg-cyan-300/15"><span className="text-xs text-cyan-200/70">Lanjut belajar</span><span className="mt-1 block font-semibold">{nextLesson.title}</span></AppLink> : <div className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 p-4 text-right text-cyan-100"><Check className="ml-auto size-5" /><span className="mt-1 block font-semibold">Jalur ini selesai</span></div>}
      </nav>
    </article>
  )
}

function ProjectPage() {
  return (
    <>
      <ProjectSection />
    </>
  )
}

function formatDate(date: string) {
  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return date
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate)
}

function MiniAppShell({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-16 md:py-24">
      <div className="mb-8">
        <p className="mb-3 text-sm font-medium text-cyan-200">Mini App</p>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl leading-7 text-zinc-400">{description}</p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#0d111a] p-5 shadow-xl shadow-black/20 sm:p-7">
        {children}
      </div>
    </section>
  )
}

function PasswordGeneratorPage() {
  const minLength = 8
  const maxLength = 2000
  const [lengthInput, setLengthInput] = useState("16")
  const length = Math.min(maxLength, Math.max(minLength, Math.trunc(Number(lengthInput))))
  const [includeUppercase, setIncludeUppercase] = useState(true)
  const [includeNumbers, setIncludeNumbers] = useState(true)
  const [includeSymbols, setIncludeSymbols] = useState(true)
  const [password, setPassword] = useState("")
  const [copied, setCopied] = useState(false)

  function generatePassword() {
    setLengthInput(String(length))
    const lowercase = "abcdefghijklmnopqrstuvwxyz"
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const numbers = "0123456789"
    const symbols = "!@#$%^&*()-_=+[]{};:,.?"
    const characterSet = [
      lowercase,
      ...(includeUppercase ? [uppercase] : []),
      ...(includeNumbers ? [numbers] : []),
      ...(includeSymbols ? [symbols] : []),
    ].join("")
    const limit = Math.floor(256 / characterSet.length) * characterSet.length
    const result: string[] = []

    while (result.length < length) {
      const bytes = new Uint8Array(Math.max(16, length - result.length))
      crypto.getRandomValues(bytes)
      for (const byte of bytes) {
        if (byte >= limit) continue
        result.push(characterSet[byte % characterSet.length])
        if (result.length === length) break
      }
    }

    setPassword(result.join(""))
    setCopied(false)
  }

  async function copyPassword() {
    if (!password) return
    await navigator.clipboard.writeText(password)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const options: { label: string; checked: boolean; onChange: (checked: boolean) => void }[] = [
    { label: "Huruf besar (A-Z)", checked: includeUppercase, onChange: setIncludeUppercase },
    { label: "Angka (0-9)", checked: includeNumbers, onChange: setIncludeNumbers },
    { label: "Simbol (!@#...)", checked: includeSymbols, onChange: setIncludeSymbols },
  ]

  return (
    <MiniAppShell
      title="Password Generator"
      description="Buat password acak langsung di browser. Password tidak dikirim ke server."
    >
      <div className="flex items-center justify-between gap-3 text-sm font-medium text-zinc-200">
        <label htmlFor="password-length">Panjang password</label>
        <input
          id="password-length"
          type="number"
          inputMode="numeric"
          min={minLength}
          max={maxLength}
          value={lengthInput}
          onChange={(event) => setLengthInput(event.target.value)}
          onBlur={() => setLengthInput(String(length))}
          className="w-24 rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-right text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
        />
      </div>
      <input
        aria-label="Slider panjang password"
        type="range"
        min={minLength}
        max={maxLength}
        value={length}
        onChange={(event) => setLengthInput(event.target.value)}
        className="mt-4 w-full accent-cyan-300"
      />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {options.map(({ label, checked, onChange }) => (
          <label key={label} className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 px-3 py-3 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => onChange(event.target.checked)}
              className="size-4 accent-cyan-300"
            />
            {label}
          </label>
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          aria-label="Password hasil generator"
          readOnly
          value={password}
          placeholder="Password akan muncul di sini"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#07090f] px-4 py-3 font-mono text-sm text-white placeholder:text-zinc-600"
        />
        <Button
          type="button"
          onClick={copyPassword}
          disabled={!password}
          className="h-11 cursor-pointer rounded-lg border border-white/15 bg-white/10 px-4 text-white hover:!bg-white/15 hover:!text-white"
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Tersalin" : "Salin"}
        </Button>
      </div>
      <Button
        type="button"
        onClick={generatePassword}
        className="mt-4 h-11 cursor-pointer rounded-lg bg-white px-5 text-zinc-950 hover:!bg-white hover:!text-zinc-950"
      >
        <LockKeyhole />
        Generate Password
      </Button>
    </MiniAppShell>
  )
}

function HashingPage() {
  const [input, setInput] = useState("")
  const [algorithm, setAlgorithm] = useState("SHA-256")
  const [hash, setHash] = useState("")
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)

  async function generateHash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setHash("")
    setCopied(false)
    try {
      const data = new TextEncoder().encode(input)
      const digest = await crypto.subtle.digest(algorithm, data)
      const result = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
      setHash(result)
    } catch {
      setError("Hash tidak dapat dibuat. Pastikan browser mendukung Web Crypto dan halaman dibuka melalui HTTPS.")
    }
  }

  async function copyHash() {
    if (!hash) return
    await navigator.clipboard.writeText(hash)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <MiniAppShell
      title="Hashing"
      description="Buat hash teks menggunakan algoritma SHA. Semua proses berjalan lokal di browser."
    >
      <form onSubmit={generateHash}>
        <label htmlFor="hash-input" className="mb-2 block text-sm font-medium text-zinc-200">Teks yang akan di-hash</label>
        <textarea
          id="hash-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          rows={5}
          placeholder="Masukkan teks di sini..."
          className="w-full resize-y rounded-lg border border-white/10 bg-[#07090f] px-4 py-3 text-sm leading-6 text-white placeholder:text-zinc-600 focus:border-cyan-300/60 focus:outline-none"
        />
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
          <label htmlFor="hash-algorithm" className="flex-1 text-sm font-medium text-zinc-200">
            Algoritma
            <select
              id="hash-algorithm"
              value={algorithm}
              onChange={(event) => setAlgorithm(event.target.value)}
              className="mt-2 block h-11 w-full rounded-lg border border-white/10 bg-[#07090f] px-3 text-sm text-white focus:border-cyan-300/60 focus:outline-none"
            >
              <option>SHA-256</option>
              <option>SHA-384</option>
              <option>SHA-512</option>
            </select>
          </label>
          <Button type="submit" className="h-11 cursor-pointer rounded-lg bg-white px-5 text-zinc-950 hover:!bg-white hover:!text-zinc-950">
            <Hash />
            Buat Hash
          </Button>
        </div>
      </form>
      {error ? <p role="alert" className="mt-5 text-sm text-rose-300">{error}</p> : null}
      {hash ? (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-zinc-200">Hasil {algorithm}</p>
            <Button
              type="button"
              onClick={copyHash}
              className="h-8 cursor-pointer rounded-lg border border-white/15 bg-white/10 px-3 text-xs text-white hover:!bg-white/15 hover:!text-white"
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "Tersalin" : "Salin"}
            </Button>
          </div>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-white/10 bg-[#07090f] p-4 font-mono text-sm leading-6 text-cyan-100">{hash}</pre>
        </div>
      ) : null}
      <p className="mt-5 text-xs leading-5 text-zinc-500">Hashing bersifat satu arah dan tidak dapat digunakan untuk mengenkripsi data.</p>
    </MiniAppShell>
  )
}

type PasswordHashAlgorithm = "bcrypt" | "argon2id"

function PasswordHashPage() {
  const [password, setPassword] = useState("")
  const [algorithm, setAlgorithm] = useState<PasswordHashAlgorithm>("argon2id")
  const [memoryMiB, setMemoryMiB] = useState(64)
  const [iterations, setIterations] = useState(3)
  const [parallelism, setParallelism] = useState(4)
  const [saltLength, setSaltLength] = useState(16)
  const [hashLength, setHashLength] = useState(32)
  const [bcryptCost, setBcryptCost] = useState(12)
  const [hash, setHash] = useState("")
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  async function generatePasswordHash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setHash("")
    setCopied(false)

    if (!password) {
      setError("Masukkan password yang ingin di-hash.")
      return
    }

    if (algorithm === "argon2id" && (memoryMiB < 8 || memoryMiB > 256 || !Number.isInteger(memoryMiB) || iterations < 1 || iterations > 20 || !Number.isInteger(iterations) || parallelism < 1 || parallelism > 32 || !Number.isInteger(parallelism) || saltLength < 8 || saltLength > 64 || !Number.isInteger(saltLength) || hashLength < 16 || hashLength > 64 || !Number.isInteger(hashLength))) {
      setError("Periksa parameter Argon2id. Memori: 8–256 MiB, iterasi: 1–20, paralelisme: 1–32, salt: 8–64 byte, dan panjang hash: 16–64 byte.")
      return
    }

    if (algorithm === "bcrypt" && (bcryptCost < 4 || bcryptCost > 16 || !Number.isInteger(bcryptCost))) {
      setError("Cost bcrypt harus berada di antara 4 dan 16.")
      return
    }

    setIsGenerating(true)
    try {
      const salt = crypto.getRandomValues(new Uint8Array(algorithm === "argon2id" ? saltLength : 16))
      const result = algorithm === "argon2id"
        ? await argon2id({
            password,
            salt,
            memorySize: memoryMiB * 1024,
            iterations,
            parallelism,
            hashLength,
            outputType: "encoded",
          })
        : await bcrypt({ password, salt, costFactor: bcryptCost, outputType: "encoded" })
      setHash(result)
    } catch {
      setError("Hash tidak dapat dibuat. Coba kurangi parameter komputasi atau gunakan browser yang lebih baru.")
    } finally {
      setIsGenerating(false)
    }
  }

  async function copyPasswordHash() {
    if (!hash) return
    await navigator.clipboard.writeText(hash)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  function parameterInput(label: string, value: number, onChange: (value: number) => void, min: number, max: number, unit: string) {
    return (
      <label className="text-sm font-medium text-zinc-200">
        {label}
        <div className="mt-2 flex items-center gap-2">
          <input
            type="number"
            min={min}
            max={max}
            value={value}
            onChange={(event) => onChange(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-white/10 bg-[#07090f] px-3 text-white focus:border-cyan-300/60 focus:outline-none"
          />
          <span className="w-14 shrink-0 text-xs text-zinc-500">{unit}</span>
        </div>
      </label>
    )
  }

  return (
    <MiniAppShell
      title="Pasword Hash"
      description="Buat password hash menggunakan Argon2id atau bcrypt. Password, salt, dan hash diproses langsung di browser."
    >
      <form onSubmit={generatePasswordHash}>
        <label htmlFor="password-hash-algorithm" className="mb-5 block text-sm font-medium text-zinc-200">
          Algoritma
          <select
            id="password-hash-algorithm"
            value={algorithm}
            onChange={(event) => setAlgorithm(event.target.value as PasswordHashAlgorithm)}
            className="mt-2 block h-11 w-full rounded-lg border border-white/10 bg-[#07090f] px-3 text-sm text-white focus:border-cyan-300/60 focus:outline-none"
          >
            <option value="bcrypt">Bcrypt</option>
            <option value="argon2id">Argon2id</option>
          </select>
        </label>

        <label htmlFor="password-hash-input" className="mb-2 block text-sm font-medium text-zinc-200">Password</label>
        <input
          id="password-hash-input"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Masukkan password..."
          className="w-full rounded-lg border border-white/10 bg-[#07090f] px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:border-cyan-300/60 focus:outline-none"
        />

        {algorithm === "argon2id" ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {parameterInput("Memori", memoryMiB, setMemoryMiB, 8, 256, "MiB")}
            {parameterInput("Iterasi", iterations, setIterations, 1, 20, "kali")}
            {parameterInput("Paralelisme", parallelism, setParallelism, 1, 32, "thread")}
            {parameterInput("Salt", saltLength, setSaltLength, 8, 64, "byte")}
            {parameterInput("Panjang hash", hashLength, setHashLength, 16, 64, "byte")}
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {parameterInput("Cost factor", bcryptCost, setBcryptCost, 4, 16, "2ⁿ putaran")}
            <div className="rounded-lg border border-white/10 px-3 py-3 text-sm text-zinc-300">
              Salt acak <span className="font-medium text-white">16 byte</span>
              <p className="mt-1 text-xs leading-5 text-zinc-500">Panjang salt mengikuti format bcrypt.</p>
            </div>
          </div>
        )}

        <Button type="submit" disabled={isGenerating} className="mt-5 h-11 cursor-pointer rounded-lg bg-white px-5 text-zinc-950 hover:!bg-white hover:!text-zinc-950 disabled:cursor-wait disabled:opacity-60">
          <LockKeyhole />
          {isGenerating ? "Membuat hash..." : "Buat Password Hash"}
        </Button>
      </form>

      {error ? <p role="alert" className="mt-5 text-sm text-rose-300">{error}</p> : null}
      {hash ? (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-zinc-200">Hasil {algorithm === "argon2id" ? "Argon2id" : "Bcrypt"}</p>
            <Button type="button" onClick={copyPasswordHash} className="h-8 cursor-pointer rounded-lg border border-white/15 bg-white/10 px-3 text-xs text-white hover:!bg-white/15 hover:!text-white">
              {copied ? <Check /> : <Copy />}
              {copied ? "Tersalin" : "Salin"}
            </Button>
          </div>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-white/10 bg-[#07090f] p-4 font-mono text-sm leading-6 text-cyan-100">{hash}</pre>
        </div>
      ) : null}
      <p className="mt-5 text-xs leading-5 text-zinc-500">Setiap hash menggunakan salt acak baru. Hash password bersifat satu arah; jangan gunakan hash ini sebagai pengganti enkripsi.</p>
    </MiniAppShell>
  )
}

function parseDateValue(date: string) {
  const timestamp = new Date(date).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const posts = useMemo(() => getBlogPosts(), [])
  const lessons = useMemo(() => getLearnLessons(), [])

  useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname)

    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  const blogSlug = path.match(/^\/blog\/([^/]+)$/)?.[1]
  const currentPost = posts.find((post) => post.slug === blogSlug)
  const categorySlug = path.match(/^\/learn-ai\/([^/]+)$/)?.[1]
  const lessonMatch = path.match(/^\/learn-ai\/([^/]+)\/([^/]+)$/)
  const currentCategory = learnCategories.find((category) => category.slug === (lessonMatch?.[1] ?? categorySlug))
  const currentLesson = lessons.find((lesson) => lesson.slug === lessonMatch?.[2] && lesson.category === currentCategory?.name)
  const isAvelenneLegalPage = [
    "/avelenne/privacy-policy",
    "/avelenne/terms-of-service",
    "/avelenne/data-deletion",
  ].includes(path)

  return (
    <Layout path={path}>
      {lessonMatch ? (
        <LearnLessonPage lesson={currentLesson} lessons={lessons} category={currentCategory} />
      ) : currentCategory ? (
        <LearnCategoryPage category={currentCategory} lessons={lessons} />
      ) : path === "/learn-ai" ? (
        <LearnAIPage lessons={lessons} />
      ) : blogSlug ? (
        <BlogPostPage post={currentPost} />
      ) : path === "/blog" ? (
        <BlogPage posts={posts} />
      ) : path === "/project" ? (
        <ProjectPage />
      ) : path === "/mini-app/openapi-viewer" ? (
        <OpenApiViewerPage />
      ) : path === "/mini-app/resume-generator" ? (
        <ResumeGeneratorPage />
      ) : path === "/mini-app/password-generator" ? (
        <PasswordGeneratorPage />
      ) : path === "/mini-app/hashing" ? (
        <HashingPage />
      ) : path === "/mini-app/password-hash" ? (
        <PasswordHashPage />
      ) : isAvelenneLegalPage ? (
        <AvelenneLegalPage path={path} />
      ) : (
        <HomePage latestPosts={posts} />
      )}
    </Layout>
  )
}

export default App
