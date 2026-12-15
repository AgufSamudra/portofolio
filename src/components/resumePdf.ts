import pdfMake from "pdfmake/build/pdfmake"
import fonts from "pdfmake/build/vfs_fonts"
import type { Content, ContentText } from "pdfmake/interfaces"

pdfMake.addVirtualFileSystem(fonts)

function inlineText(element: Element): ContentText[] {
  return Array.from(element.childNodes).flatMap((node): ContentText[] => {
    if (node.nodeType === Node.TEXT_NODE) return [{ text: node.textContent ?? "" }]
    if (!(node instanceof HTMLElement) || node.tagName === "P") return []

    const text = inlineText(node)
    if (node instanceof HTMLAnchorElement) {
      return text.map((part) => ({
        ...part,
        link: node.getAttribute("href") ?? undefined,
        color: "#1155cc",
        decoration: "underline",
      }))
    }
    if (node.tagName === "STRONG") {
      return text.map((part) => ({
        ...part,
        bold: true,
        color: node.classList.contains("resume-muted") ? "#999999" : part.color,
      }))
    }
    return text
  })
}

function resumeBlocks(element: Element): Content[] {
  return Array.from(element.children).flatMap((child): Content[] => {
    switch (child.tagName) {
      case "H2":
        return [{ text: inlineText(child), headlineLevel: 1, bold: true, fontSize: 12, margin: [0, 18, 0, 6] }]
      case "H3":
        return [{ text: inlineText(child), headlineLevel: 2, bold: true, fontSize: 12, margin: [0, 16, 0, 4] }]
      case "P":
        return [{ text: inlineText(child), alignment: child.classList.contains("resume-summary") ? "justify" : undefined }]
      case "UL":
        return [{
          margin: [25, 0, 0, 0],
          ul: Array.from(child.children, (item) => ({
            stack: [{ text: inlineText(item) }, ...resumeBlocks(item)],
          })),
        }]
      default:
        if (child.classList.contains("resume-contact")) {
          return [{ stack: resumeBlocks(child), alignment: "center", bold: true }]
        }
        return resumeBlocks(child)
    }
  })
}

export async function downloadResumePdf(preview: HTMLElement, name: string) {
  const safeName = name.trim().replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 80).replace(/^-|-$/g, "")
  const content = resumeBlocks(preview)

  await pdfMake.createPdf({
    pageSize: "A4",
    pageMargins: 14.4,
    defaultStyle: { fontSize: 11 },
    info: { title: `Resume - ${name.trim()}` },
    content,
    pageBreakBefore: (node, container) =>
      Boolean(node.headlineLevel && container.getFollowingNodesOnPage().length === 0),
  }).download(safeName ? `resume-${safeName}.pdf` : "resume.pdf")
}
