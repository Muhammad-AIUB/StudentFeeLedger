// SAMPLE DATA FOR UI DEVELOPMENT ONLY.
// All names, numbers and amounts are fictitious. Replace with API data later.

export type StudentPaymentStatus = "paid" | "partial" | "due"

export interface Student {
  id: string
  name: string
  mobile: string
  program: string
  branch: string
  totalPayable: number
  totalPaid: number
  due: number
  status: StudentPaymentStatus
}

export const programs = ["HSC Science", "HSC Commerce", "SSC Preparation", "Admission Test Prep", "English Spoken"]
export const branches = ["Main Campus", "North Branch", "South Branch"]

export const mockStudents: Student[] = [
  { id: "SFL-1001", name: "Rahim Chowdhury", mobile: "01716480894", program: "HSC Commerce", branch: "Main Campus", totalPayable: 20000, totalPaid: 20000, due: 0, status: "paid" },
  { id: "SFL-1002", name: "Karim Uddin", mobile: "01717784483", program: "HSC Science", branch: "South Branch", totalPayable: 24000, totalPaid: 24000, due: 0, status: "paid" },
  { id: "SFL-1003", name: "Nusrat Islam", mobile: "01766126116", program: "HSC Science", branch: "Main Campus", totalPayable: 24000, totalPaid: 24000, due: 0, status: "paid" },
  { id: "SFL-1004", name: "Sadia Islam", mobile: "01785893910", program: "HSC Science", branch: "Main Campus", totalPayable: 24000, totalPaid: 6000, due: 18000, status: "partial" },
  { id: "SFL-1005", name: "Tanvir Islam", mobile: "01787457446", program: "English Spoken", branch: "South Branch", totalPayable: 12000, totalPaid: 0, due: 12000, status: "due" },
  { id: "SFL-1006", name: "Mehedi Khan", mobile: "01716252221", program: "HSC Science", branch: "South Branch", totalPayable: 24000, totalPaid: 0, due: 24000, status: "due" },
  { id: "SFL-1007", name: "Farhana Akter", mobile: "01725809806", program: "SSC Preparation", branch: "South Branch", totalPayable: 18000, totalPaid: 13500, due: 4500, status: "partial" },
  { id: "SFL-1008", name: "Imran Rahman", mobile: "01723831903", program: "English Spoken", branch: "South Branch", totalPayable: 12000, totalPaid: 4500, due: 7500, status: "partial" },
  { id: "SFL-1009", name: "Sumaiya Sarker", mobile: "01783517017", program: "HSC Commerce", branch: "South Branch", totalPayable: 20000, totalPaid: 20000, due: 0, status: "paid" },
  { id: "SFL-1010", name: "Arif Ahmed", mobile: "01737643310", program: "English Spoken", branch: "North Branch", totalPayable: 12000, totalPaid: 12000, due: 0, status: "paid" },
  { id: "SFL-1011", name: "Jannat Uddin", mobile: "01788592782", program: "Admission Test Prep", branch: "North Branch", totalPayable: 30000, totalPaid: 18000, due: 12000, status: "partial" },
  { id: "SFL-1012", name: "Rakib Chowdhury", mobile: "01734127884", program: "SSC Preparation", branch: "South Branch", totalPayable: 18000, totalPaid: 18000, due: 0, status: "paid" },
  { id: "SFL-1013", name: "Tasnim Islam", mobile: "01776453392", program: "HSC Science", branch: "North Branch", totalPayable: 24000, totalPaid: 18000, due: 6000, status: "partial" },
  { id: "SFL-1014", name: "Shakib Begum", mobile: "01725846520", program: "SSC Preparation", branch: "South Branch", totalPayable: 18000, totalPaid: 4500, due: 13500, status: "partial" },
  { id: "SFL-1015", name: "Mim Khan", mobile: "01775627516", program: "HSC Commerce", branch: "North Branch", totalPayable: 20000, totalPaid: 8000, due: 12000, status: "partial" },
  { id: "SFL-1016", name: "Hasan Hossain", mobile: "01752110478", program: "HSC Science", branch: "North Branch", totalPayable: 24000, totalPaid: 18000, due: 6000, status: "partial" },
  { id: "SFL-1017", name: "Nabila Chowdhury", mobile: "01719229206", program: "English Spoken", branch: "Main Campus", totalPayable: 12000, totalPaid: 7000, due: 5000, status: "partial" },
  { id: "SFL-1018", name: "Fahim Rahman", mobile: "01718142912", program: "Admission Test Prep", branch: "South Branch", totalPayable: 30000, totalPaid: 7500, due: 22500, status: "partial" },
  { id: "SFL-1019", name: "Lamia Rahman", mobile: "01769812891", program: "English Spoken", branch: "North Branch", totalPayable: 12000, totalPaid: 0, due: 12000, status: "due" },
  { id: "SFL-1020", name: "Sohel Khan", mobile: "01771967692", program: "SSC Preparation", branch: "North Branch", totalPayable: 18000, totalPaid: 18000, due: 0, status: "paid" },
  { id: "SFL-1021", name: "Rima Akter", mobile: "01717912728", program: "English Spoken", branch: "Main Campus", totalPayable: 12000, totalPaid: 12000, due: 0, status: "paid" },
  { id: "SFL-1022", name: "Asif Rahman", mobile: "01762472380", program: "HSC Commerce", branch: "North Branch", totalPayable: 20000, totalPaid: 12000, due: 8000, status: "partial" },
  { id: "SFL-1023", name: "Maliha Ahmed", mobile: "01747290936", program: "HSC Commerce", branch: "Main Campus", totalPayable: 20000, totalPaid: 15000, due: 5000, status: "partial" },
  { id: "SFL-1024", name: "Naeem Khan", mobile: "01765740154", program: "English Spoken", branch: "North Branch", totalPayable: 12000, totalPaid: 12000, due: 0, status: "paid" },
  { id: "SFL-1025", name: "Tania Khan", mobile: "01733651543", program: "HSC Commerce", branch: "Main Campus", totalPayable: 20000, totalPaid: 20000, due: 0, status: "paid" },
  { id: "SFL-1026", name: "Zahid Islam", mobile: "01789070818", program: "HSC Commerce", branch: "Main Campus", totalPayable: 20000, totalPaid: 20000, due: 0, status: "paid" },
  { id: "SFL-1027", name: "Priya Rahman", mobile: "01766230047", program: "SSC Preparation", branch: "South Branch", totalPayable: 18000, totalPaid: 18000, due: 0, status: "paid" },
  { id: "SFL-1028", name: "Omar Chowdhury", mobile: "01779188088", program: "English Spoken", branch: "South Branch", totalPayable: 12000, totalPaid: 4500, due: 7500, status: "partial" },
  { id: "SFL-1029", name: "Sharmin Hossain", mobile: "01785064182", program: "Admission Test Prep", branch: "North Branch", totalPayable: 30000, totalPaid: 0, due: 30000, status: "due" },
  { id: "SFL-1030", name: "Kamal Khan", mobile: "01774628898", program: "Admission Test Prep", branch: "South Branch", totalPayable: 30000, totalPaid: 30000, due: 0, status: "paid" },
]
