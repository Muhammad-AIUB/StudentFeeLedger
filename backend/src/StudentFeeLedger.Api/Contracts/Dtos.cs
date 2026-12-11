namespace StudentFeeLedger.Api.Contracts;

// Request DTOs use nullable members so a missing field is reported as a validation error, not silently defaulted.
public record CreateBranchRequest(string? Name, string? Code, string? City);
public record BranchResponse(int Id, string Name, string Code, string City, DateTime CreatedAt);

public record CourseInput(string? Name, int? CurrentFee);
public record CreateProgramRequest(string? Name, List<CourseInput>? Courses);
public record UpdateCourseFeeRequest(int? CurrentFee);
public record CourseResponse(int Id, int ProgramId, string Name, int CurrentFee, DateTime UpdatedAt);
public record ProgramResponse(int Id, string Name, DateTime CreatedAt, List<CourseResponse> Courses);

public record CreateStudentRequest(
    string? Name, string? Mobile, int? BranchId, int? ProgramId, List<int>? CourseIds, decimal? DiscountPercent);

public record StudentCourseResponse(
    int CourseId, string CourseName, int Fee, int DiscountAmount, int PayableAmount);

public record PaymentResponse(
    int Id, string ReceiptNumber, int Amount, DateTime ReceivedAt, DateTime CreatedAt, bool IsReversed);

public record ReversalResponse(int Id, int PaymentId, string ReceiptNumber, int Amount, string Reason, DateTime ReversedAt);

public record StudentDetailResponse(
    int Id, string StudentCode, string Name, string Mobile,
    int BranchId, string BranchName, int ProgramId, string ProgramName,
    decimal DiscountPercent, int TotalFee, int TotalDiscount, int TotalPayable,
    int TotalPaid, int Due, DateTime CreatedAt,
    List<StudentCourseResponse> Courses,
    List<PaymentResponse> Payments,
    List<ReversalResponse> Reversals);

public record StudentListItem(
    int Id, string StudentCode, string Name, string Mobile, string ProgramName,
    int TotalPayable, int TotalPaid, int Due);

// Payments. Amount is a decimal on the wire only so a fractional value can be reported as a validation error
// instead of being silently truncated. ReceivedAt is an ISO-8601 string; a value without an offset is read as UTC.
public record CreatePaymentRequest(int? BranchId, decimal? Amount, string? ReceivedAt);
public record CreatePaymentResponse(
    int PaymentId, int StudentId, int BranchId, string ReceiptNumber, int Amount, DateTime ReceivedAt, int RemainingDue);

public record ReversePaymentRequest(string? Reason);
public record ReversedPaymentInfo(
    int PaymentId, int StudentId, int BranchId, string ReceiptNumber, int Amount, DateTime ReceivedAt);
public record ReversalInfo(int ReversalId, string Reason, DateTime ReversedAt);
public record ReversePaymentResponse(ReversedPaymentInfo Payment, ReversalInfo Reversal, int RemainingDue);

// Reports. Amounts are whole Taka; timestamps are UTC instants (clients show them in Asia/Dhaka).
public record CollectionSummary(long TotalPaymentsReceived, long TotalReversed, long NetCollection, int TransactionCount);

public record CollectionTransaction(
    string Type, string ReceiptNumber, int StudentId, string StudentCode, string StudentName, int Amount,
    DateTime TransactionAt, int BranchId, string BranchName, string Status,
    string? ReversalReason, DateTime? OriginalPaymentAt);

public record CollectionReportResponse(
    int BranchId, string BranchName, string Date, string TimeZone, DateTime FromUtc, DateTime ToUtc,
    CollectionSummary Summary, List<CollectionTransaction> Transactions);

public record DueReportProgramRow(
    int ProgramId, string ProgramName, int StudentCount, long TotalPayable, long TotalPaid, long OutstandingDue);

public record DueReportResponse(
    string ReportType, int BranchId, string BranchName, long TotalPayable, long TotalPaid, long TotalOutstandingDue,
    List<DueReportProgramRow> Programs);
