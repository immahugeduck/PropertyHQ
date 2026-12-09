/**
 * "Export for Vellum": the property list as a CSV that Vellum's Properties → "Add several"
 * reads directly. Column names are part of that contract; Vellum maps each one to a field on its
 * property fact sheet, so don't rename them without updating Vellum's importer too.
 */
export const VELLUM_COLUMNS = [
  "name",
  "address",
  "city",
  "state",
  "zip_code",
  "owner",
  "owner_phone",
  "tenant",
  "tenant_phone",
  "notes",
] as const

export type VellumProperty = {
  id: string
  name: string
  address: string
  city: string | null
  state: string | null
  zip_code: string | null
  notes: string | null
  owner: { first_name: string | null; last_name: string | null; company_name: string | null; phone: string | null } | null
}

export type VellumTenant = {
  first_name: string | null
  last_name: string | null
  phone: string | null
  status: string | null
  is_demo?: boolean | null
}

/**
 * One CSV cell. Cells that a spreadsheet would run as a formula (=, @, or +/- not starting a
 * number) get a leading apostrophe; phone numbers like "+1 765…" are left alone so they import
 * cleanly.
 */
export function csvCell(raw: string | null | undefined): string {
  const value = (raw ?? "").replace(/\r\n?/g, "\n")
  const safe = /^[=@\t\r]/.test(value) || /^[+-](?![\d\s(])/.test(value) ? `'${value}` : value
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const fullName = (first: string | null | undefined, last: string | null | undefined) =>
  [first, last].map((s) => s?.trim()).filter(Boolean).join(" ")

/**
 * Build the CSV. Only current tenants (active or pending) go in, and demo tenants never do. When
 * a unit has more than one, names are joined with "; " and the first phone number on file is used.
 */
export function buildVellumCsv(properties: VellumProperty[], tenantsByProperty: Map<string, VellumTenant[]>): string {
  const lines = [VELLUM_COLUMNS.join(",")]
  for (const p of properties) {
    const tenants = (tenantsByProperty.get(p.id) ?? []).filter(
      (t) => !t.is_demo && (t.status === "active" || t.status === "pending"),
    )
    const owner = p.owner
      ? p.owner.company_name?.trim() || fullName(p.owner.first_name, p.owner.last_name)
      : ""
    const row = [
      p.name,
      p.address,
      p.city,
      p.state,
      p.zip_code,
      owner,
      p.owner?.phone ?? "",
      tenants.map((t) => fullName(t.first_name, t.last_name)).filter(Boolean).join("; "),
      tenants.find((t) => t.phone?.trim())?.phone ?? "",
      p.notes,
    ]
    lines.push(row.map(csvCell).join(","))
  }
  // Byte-order mark so Excel opens accented names correctly; Vellum strips it.
  return "﻿" + lines.join("\r\n") + "\r\n"
}
