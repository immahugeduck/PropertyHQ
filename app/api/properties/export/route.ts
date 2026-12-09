import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { buildVellumCsv, type VellumTenant } from "@/lib/vellum-export"

export const runtime = "nodejs"

/**
 * GET /api/properties/export: the signed-in manager's properties as a CSV for Vellum's
 * Properties → "Add several". Reads are filtered to this manager's rows on top of RLS.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new NextResponse("Unauthorized", { status: 401 })

  const { data: properties, error } = await supabase
    .from("properties")
    // Two foreign keys link properties to property_owners (owner_id, and owner_id + user_id), so
    // the embed has to name one or PostgREST rejects it as ambiguous (PGRST201).
    .select(
      "id, name, address, city, state, zip_code, notes, owner:property_owners!properties_owner_id_fkey(first_name, last_name, company_name, phone)",
    )
    .eq("user_id", user.id)
    .order("name", { ascending: true })
  if (error) {
    console.error("Vellum export: properties", error)
    return new NextResponse("Couldn't load properties", { status: 500 })
  }

  const { data: tenants, error: tenantError } = await supabase
    .from("tenants")
    .select("property_id, first_name, last_name, phone, status, is_demo")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
  if (tenantError) {
    console.error("Vellum export: tenants", tenantError)
    return new NextResponse("Couldn't load tenants", { status: 500 })
  }

  const byProperty = new Map<string, VellumTenant[]>()
  for (const t of tenants ?? []) {
    if (!t.property_id) continue
    byProperty.set(t.property_id, [...(byProperty.get(t.property_id) ?? []), t])
  }

  const rows = (properties ?? []).map((p) => ({
    ...p,
    // Supabase types a to-one join as an array or an object depending on the schema cache.
    owner: Array.isArray(p.owner) ? (p.owner[0] ?? null) : (p.owner ?? null),
  }))
  const csv = buildVellumCsv(rows, byProperty)
  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="properties-for-vellum-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
