// Pure validation helpers for the Setup page. Fees are whole Bangladeshi Taka (৳).

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase()

export const sameName = (a: string, b: string) => norm(a) === norm(b)

/** Returns an error message, or null when the fee text is a non-negative whole number. */
export function validateFee(raw: string): string | null {
  const v = raw.trim()
  if (v === "") return "Enter a fee (use 0 for a free course)."
  if (v.startsWith("-")) return "Fee cannot be negative."
  if (!/^\d+$/.test(v)) return "Fee must be a whole taka amount (digits only, no decimals)."
  if (!Number.isSafeInteger(Number(v))) return "Fee is too large."
  return null
}

export interface BranchInput {
  name: string
  code: string
  city: string
}
export type BranchErrors = Partial<Record<keyof BranchInput, string>>

export function validateBranch(input: BranchInput, existing: BranchInput[]): BranchErrors {
  const errors: BranchErrors = {}
  if (!input.name.trim()) errors.name = "Branch name is required."
  else if (existing.some((b) => sameName(b.name, input.name)))
    errors.name = "A branch with this name already exists."
  if (!input.code.trim()) errors.code = "Branch code is required."
  else if (existing.some((b) => sameName(b.code, input.code)))
    errors.code = "A branch with this code already exists."
  if (!input.city.trim()) errors.city = "City / location is required."
  return errors
}

export interface CourseDraft {
  key: string
  name: string
  fee: string
}
export interface ProgramErrors {
  name?: string
  courses?: string
  /** Per-course errors keyed by draft key. */
  rows: Record<string, { name?: string; fee?: string }>
}

export function validateProgram(
  name: string,
  courses: CourseDraft[],
  existingProgramNames: string[],
): ProgramErrors {
  const errors: ProgramErrors = { rows: {} }
  if (!name.trim()) errors.name = "Program name is required."
  else if (existingProgramNames.some((n) => sameName(n, name)))
    errors.name = "A program with this name already exists."
  if (courses.length === 0) errors.courses = "Add at least one course."
  courses.forEach((c, i) => {
    const row: { name?: string; fee?: string } = {}
    if (!c.name.trim()) row.name = "Course name is required."
    else if (courses.some((o, j) => j < i && sameName(o.name, c.name)))
      row.name = "Duplicate course name in this program."
    const feeErr = validateFee(c.fee)
    if (feeErr) row.fee = feeErr
    if (row.name || row.fee) errors.rows[c.key] = row
  })
  return errors
}

export const hasProgramErrors = (e: ProgramErrors) =>
  !!e.name || !!e.courses || Object.keys(e.rows).length > 0
