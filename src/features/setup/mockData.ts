// SAMPLE DATA FOR UI DEVELOPMENT ONLY. Setup changes live in local page state and are lost on reload.

import { admissionPrograms, type AdmissionProgram } from "@/features/admission/mockData"

export interface SetupBranch {
  id: string
  name: string
  code: string
  city: string
}

export const initialBranches: SetupBranch[] = [
  { id: "br-main", name: "Main Campus", code: "MAIN", city: "Dhaka" },
  { id: "br-north", name: "North Branch", code: "NORTH", city: "Uttara, Dhaka" },
  { id: "br-south", name: "South Branch", code: "SOUTH", city: "Chattogram" },
]

/** Copy of the sample programs so edits here never mutate the data other pages import. */
export const initialPrograms: AdmissionProgram[] = admissionPrograms.map((p) => ({
  ...p,
  courses: p.courses.map((c) => ({ ...c })),
}))
