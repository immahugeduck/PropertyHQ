import { describe, expect, it } from "vitest"
import { buildVellumCsv, csvCell, VELLUM_COLUMNS } from "./vellum-export"

const owner = { first_name: "Bree", last_name: "K", company_name: "BK Properties", phone: "765-555-0100" }

describe("buildVellumCsv", () => {
  it("writes the columns Vellum reads, one row per property", () => {
    const csv = buildVellumCsv(
      [
        { id: "p1", name: "Maple Duplex", address: "12 Maple St", city: "Greencastle", state: "IN", zip_code: "46135", notes: "Side door sticks", owner },
        { id: "p2", name: "12 Oak St", address: "12 Oak St", city: "Clayton", state: "IN", zip_code: "46118", notes: null, owner: null },
      ],
      new Map([
        [
          "p1",
          [
            { first_name: "Jane", last_name: "Doe", phone: null, status: "active" },
            { first_name: "John", last_name: "Doe", phone: "765-555-0199", status: "active" },
            { first_name: "Old", last_name: "Tenant", phone: "1", status: "inactive" },
            { first_name: "Demo", last_name: "Person", phone: "2", status: "active", is_demo: true },
          ],
        ],
      ]),
    )
    expect(csv.startsWith("﻿")).toBe(true)
    const lines = csv.slice(1).trimEnd().split("\r\n")
    expect(lines[0]).toBe(VELLUM_COLUMNS.join(","))
    expect(lines[1]).toBe("Maple Duplex,12 Maple St,Greencastle,IN,46135,BK Properties,765-555-0100,Jane Doe; John Doe,765-555-0199,Side door sticks")
    expect(lines[2]).toBe("12 Oak St,12 Oak St,Clayton,IN,46118,,,,,")
  })

  it("uses the owner's name when there's no company", () => {
    const csv = buildVellumCsv(
      [{ id: "a", name: "A", address: "1 A St", city: null, state: null, zip_code: null, notes: null, owner: { ...owner, company_name: " " } }],
      new Map(),
    )
    expect(csv).toContain(",Bree K,")
  })
})

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('12 Oak St, Unit "B"')).toBe('"12 Oak St, Unit ""B"""')
    expect(csvCell("line one\r\nline two")).toBe('"line one\nline two"')
  })
  it("defuses spreadsheet formulas but keeps phone numbers", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)")
    expect(csvCell("@cmd")).toBe("'@cmd")
    expect(csvCell("-bad")).toBe("'-bad")
    expect(csvCell("+1 765-555-0100")).toBe("+1 765-555-0100")
    expect(csvCell(null)).toBe("")
  })
})
