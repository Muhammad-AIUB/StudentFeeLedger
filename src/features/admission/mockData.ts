// SAMPLE DATA FOR UI DEVELOPMENT ONLY.
// Programs, courses and fees are fictitious. Replace with API data later.

export interface Course {
  id: string
  name: string
  /** Fee in whole Bangladeshi Taka (৳). */
  fee: number
}

export interface AdmissionProgram {
  id: string
  name: string
  courses: Course[]
}

export const admissionPrograms: AdmissionProgram[] = [
  {
    id: "hsc-science",
    name: "HSC Science",
    courses: [
      { id: "hs-phy", name: "Physics", fee: 6500 },
      { id: "hs-chem", name: "Chemistry", fee: 6000 },
      { id: "hs-math", name: "Higher Mathematics", fee: 7000 },
      { id: "hs-bio", name: "Biology", fee: 5500 },
      { id: "hs-ict", name: "ICT", fee: 3500 },
    ],
  },
  {
    id: "hsc-commerce",
    name: "HSC Commerce",
    courses: [
      { id: "hc-acc", name: "Accounting", fee: 6000 },
      { id: "hc-bus", name: "Business Organisation", fee: 4500 },
      { id: "hc-fin", name: "Finance & Banking", fee: 5000 },
      { id: "hc-sta", name: "Statistics", fee: 3800 },
    ],
  },
  {
    id: "ssc-prep",
    name: "SSC Preparation",
    courses: [
      { id: "ss-math", name: "General Mathematics", fee: 4500 },
      { id: "ss-sci", name: "General Science", fee: 4000 },
      { id: "ss-eng", name: "English", fee: 3500 },
      { id: "ss-ban", name: "Bangla", fee: 3000 },
    ],
  },
  {
    id: "admission-test",
    name: "Admission Test Prep",
    courses: [
      { id: "at-eng", name: "Engineering Admission", fee: 12500 },
      { id: "at-med", name: "Medical Admission", fee: 11000 },
      { id: "at-uni", name: "University Admission", fee: 9500 },
      { id: "at-mock", name: "Mock Test Series", fee: 2500 },
    ],
  },
  {
    id: "english-spoken",
    name: "English Spoken",
    courses: [
      { id: "es-basic", name: "Basic Spoken English", fee: 4000 },
      { id: "es-adv", name: "Advanced Spoken English", fee: 6500 },
      { id: "es-ielts", name: "IELTS Preparation", fee: 9000 },
    ],
  },
]
