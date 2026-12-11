import { api } from "./client"
import type {
  Branch,
  CollectionReport,
  Course,
  CreateBranchRequest,
  CreatePaymentRequest,
  CreatePaymentResponse,
  CreateProgramRequest,
  CreateStudentRequest,
  DueReport,
  Program,
  ReversePaymentResponse,
  StudentDetail,
  StudentListItem,
} from "./types"

export const listBranches = (signal?: AbortSignal) => api.get<Branch[]>("/branches", signal)
export const createBranch = (body: CreateBranchRequest) => api.post<Branch>("/branches", body)

export const listPrograms = (signal?: AbortSignal) => api.get<Program[]>("/programs", signal)
export const createProgram = (body: CreateProgramRequest) => api.post<Program>("/programs", body)
export const updateCourseFee = (courseId: number, currentFee: number) =>
  api.patch<Course>(`/courses/${courseId}`, { currentFee })

export const listStudents = (search: string, signal?: AbortSignal) =>
  api.get<StudentListItem[]>(search ? `/students?search=${encodeURIComponent(search)}` : "/students", signal)
export const getStudent = (id: number | string, signal?: AbortSignal) =>
  api.get<StudentDetail>(`/students/${encodeURIComponent(String(id))}`, signal)
export const createStudent = (body: CreateStudentRequest) => api.post<StudentDetail>("/students", body)

export const receivePayment = (studentId: number, body: CreatePaymentRequest) =>
  api.post<CreatePaymentResponse>(`/students/${studentId}/payments`, body)
export const reversePayment = (paymentId: number, reason: string) =>
  api.post<ReversePaymentResponse>(`/payments/${paymentId}/reversal`, { reason })

export const getCollectionReport = (branchId: number, date: string, signal?: AbortSignal) =>
  api.get<CollectionReport>(`/branches/${branchId}/collections?date=${encodeURIComponent(date)}`, signal)
export const getDueReport = (branchId: number, signal?: AbortSignal) =>
  api.get<DueReport>(`/branches/${branchId}/due-report`, signal)
