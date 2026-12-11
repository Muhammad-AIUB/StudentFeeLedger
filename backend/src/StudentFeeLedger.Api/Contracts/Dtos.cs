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
