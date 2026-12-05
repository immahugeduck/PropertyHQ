import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// public/pdf.worker.min.mjs is a committed copy of the pdf.js worker. pdf.js
// refuses to render if the worker and library versions differ, so upgrading
// pdfjs-dist without re-copying the worker would silently break the lease viewer.
describe("pdf.js worker copy", () => {
  it("matches the installed pdfjs-dist version", () => {
    const pkg = JSON.parse(readFileSync("node_modules/pdfjs-dist/package.json", "utf8")) as { version: string }
    const worker = readFileSync("public/pdf.worker.min.mjs", "utf8")
    expect(worker).toContain(`pdfjsVersion = ${pkg.version}`)
  })

  it("is on a version without the arbitrary-JS-in-PDF flaw (fixed in 6.2.108)", () => {
    const pkg = JSON.parse(readFileSync("node_modules/pdfjs-dist/package.json", "utf8")) as { version: string }
    const [maj, min, patch] = pkg.version.split(".").map(Number)
    expect(maj > 6 || (maj === 6 && (min > 2 || (min === 2 && patch >= 108)))).toBe(true)
  })
})
