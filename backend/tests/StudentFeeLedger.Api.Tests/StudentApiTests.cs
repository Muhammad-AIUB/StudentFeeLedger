using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using StudentFeeLedger.Api.Contracts;

namespace StudentFeeLedger.Api.Tests;

/// <summary>Admission and student read endpoints against real PostgreSQL.</summary>
public class StudentApiTests(PostgresFixture fx) : ApiTestBase(fx)
{
    [PgFact]
    public async Task Admission_creates_correct_course_snapshots_and_totals()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1500, 2500, 3000);
        var s = await AdmitOk(b, p, p.Courses.Select(c => c.Id), 10m);

        Assert.Equal(7000, s.TotalFee);
        Assert.Equal(700, s.TotalDiscount);
        Assert.Equal(6300, s.TotalPayable);
        Assert.Equal(0, s.TotalPaid);
        Assert.Equal(6300, s.Due);
        Assert.Equal([150, 250, 300], s.Courses.Select(c => c.DiscountAmount).ToArray());
        Assert.Equal([1500, 2500, 3000], s.Courses.Select(c => c.Fee).ToArray());
        Assert.Equal([1350, 2250, 2700], s.Courses.Select(c => c.PayableAmount).ToArray());
        Assert.Equal($"STU-{s.Id:D6}", s.StudentCode);

        await using var db = Fx.NewDb();
        var rows = await db.StudentCourses.Where(x => x.StudentId == s.Id).OrderBy(x => x.CourseId).ToListAsync();
        Assert.Equal(3, rows.Count);
        Assert.Equal(p.Courses.Select(c => c.Name).ToArray(), rows.Select(r => r.CourseNameSnapshot).ToArray());
        Assert.Equal(s.TotalDiscount, rows.Sum(r => r.DiscountAmount));
    }

    [PgFact]
    public async Task Discount_allocation_sums_to_total_in_database()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(400, 600);
        var s = await AdmitOk(b, p, p.Courses.Select(c => c.Id), 12.35m);
        Assert.Equal(124, s.TotalDiscount);
        Assert.Equal(124, s.Courses.Sum(c => c.DiscountAmount));
    }

    [PgFact]
    public async Task Fees_come_from_the_database_not_the_request()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000, 2000);
        var ids = p.Courses.Select(c => c.Id).ToArray();

        // Client tries to smuggle in its own fees / totals; none of these properties exist on the contract.
        var body = $$"""
        {"name":"Sneaky {{Uniq()}}","mobile":"01711111111","branchId":{{b.Id}},"programId":{{p.Id}},
         "courseIds":[{{ids[0]}},{{ids[1]}}],"discountPercent":0,
         "totalFee":1,"totalDiscount":0,"totalPayable":1,"payable":1,"fee":1,
         "courses":[{"courseId":{{ids[0]}},"fee":1,"feeSnapshot":1,"payableAmount":1}]}
        """;
        var r = await PostRaw(Client, "/students", body);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var s = (await r.Content.ReadFromJsonAsync<StudentDetailResponse>(Json))!;
        Assert.Equal(3000, s.TotalFee);
        Assert.Equal(3000, s.TotalPayable);
        Assert.Equal([1000, 2000], s.Courses.Select(c => c.Fee).ToArray());
    }

    [PgFact]
    public async Task Course_from_another_program_is_rejected_and_nothing_is_saved()
    {
        var b = await CreateBranch();
        var p1 = await CreateProgram(1000);
        var p2 = await CreateProgram(2000);
        var mobile = "0188" + Random.Shared.Next(1000000, 9999999);
        var r = await Admit(b, p1, [p1.Courses[0].Id, p2.Courses[0].Id], 0m, mobile: mobile);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        await using var db = Fx.NewDb();
        Assert.False(db.Students.Any(s => s.Mobile == mobile));
    }

    [PgFact]
    public async Task Duplicate_course_ids_are_rejected()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var id = p.Courses[0].Id;
        var r = await Admit(b, p, [id, id], 0m);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [PgFact]
    public async Task Empty_course_list_is_rejected()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        Assert.Equal(HttpStatusCode.BadRequest, (await Admit(b, p, [], 0m)).StatusCode);
    }

    [PgTheory]
    [InlineData("12.345")]
    [InlineData("-0.01")]
    [InlineData("100.01")]
    [InlineData("101")]
    [InlineData("null")]
    public async Task Invalid_discount_is_rejected(string pct)
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var body = $$"""{"name":"X","mobile":"01712345678","branchId":{{b.Id}},"programId":{{p.Id}},"courseIds":[{{p.Courses[0].Id}}],"discountPercent":{{pct}}}""";
        var r = await PostRaw(Client, "/students", body);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [PgTheory]
    [InlineData(0, 0)]
    [InlineData(12.35, 124)]
    [InlineData(100, 1000)]
    public async Task Valid_discount_boundaries_are_accepted(double pct, int expectedDiscount)
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var s = await AdmitOk(b, p, [p.Courses[0].Id], (decimal)pct);
        Assert.Equal(expectedDiscount, s.TotalDiscount);
        Assert.Equal(1000 - expectedDiscount, s.TotalPayable);
    }

    [PgTheory]
    [InlineData("""{"name":"","mobile":"01712345678"}""")]
    [InlineData("""{"name":"A","mobile":"abc"}""")]
    [InlineData("""{"name":"A","mobile":"01712345678"}""")] // missing branch/program/courses/discount
    [InlineData("{ broken")]
    public async Task Invalid_admission_request_returns_400(string body)
    {
        var r = await PostRaw(Client, "/students", body);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [PgFact]
    public async Task Unknown_branch_program_or_course_returns_404()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var cid = p.Courses[0].Id;
        Assert.Equal(HttpStatusCode.NotFound,
            (await Client.PostAsJsonAsync("/students", new CreateStudentRequest("A", "01712345678", 2147000000, p.Id, [cid], 0m))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await Client.PostAsJsonAsync("/students", new CreateStudentRequest("A", "01712345678", b.Id, 2147000000, [cid], 0m))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await Client.PostAsJsonAsync("/students", new CreateStudentRequest("A", "01712345678", b.Id, p.Id, [cid, 2147000000], 0m))).StatusCode);
    }

    [PgFact]
    public async Task Unknown_student_returns_404()
    {
        Assert.Equal(HttpStatusCode.NotFound, (await Client.GetAsync("/students/2147000000")).StatusCode);
    }

    [PgFact]
    public async Task Course_fee_update_does_not_change_existing_snapshots_but_applies_to_new_admissions()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var cid = p.Courses[0].Id;
        var before = await AdmitOk(b, p, [cid], 10m);

        var patch = await Client.PatchAsJsonAsync($"/courses/{cid}", new UpdateCourseFeeRequest(5000));
        Assert.Equal(HttpStatusCode.OK, patch.StatusCode);

        var after = await GetStudent(before.Id);
        Assert.Equal(before.TotalFee, after.TotalFee);
        Assert.Equal(before.TotalDiscount, after.TotalDiscount);
        Assert.Equal(before.TotalPayable, after.TotalPayable);
        Assert.Equal(1000, after.Courses[0].Fee);
        Assert.Equal(100, after.Courses[0].DiscountAmount);
        await using (var db = Fx.NewDb())
            Assert.Equal(1000, db.StudentCourses.Single(x => x.StudentId == before.Id).FeeSnapshot);

        var fresh = await AdmitOk(b, p, [cid], 10m);
        Assert.Equal(5000, fresh.TotalFee);
        Assert.Equal(4500, fresh.TotalPayable);
    }

    [PgFact]
    public async Task Failure_part_way_through_admission_rolls_everything_back()
    {
        var b = await CreateBranch();
        var u = Uniq();
        var created = await Client.PostAsJsonAsync("/programs", new CreateProgramRequest($"Boom {u}",
            [new CourseInput("OK course", 1000), new CourseInput("ATOMICITY_BOOM", 1000)]));
        var p = (await created.Content.ReadFromJsonAsync<ProgramResponse>(Json))!;
        var mobile = "0199" + Random.Shared.Next(1000000, 9999999);

        // The test trigger raises while inserting the second student_courses row.
        var failed = false;
        try
        {
            var r = await Admit(b, p, p.Courses.Select(c => c.Id), 0m, mobile: mobile);
            failed = r.StatusCode == HttpStatusCode.InternalServerError;
        }
        catch (Exception) { failed = true; }
        Assert.True(failed, "the forced failure should surface as a 500/exception");

        await using var db = Fx.NewDb();
        Assert.False(db.Students.Any(s => s.Mobile == mobile));
        Assert.False(db.StudentCourses.Any(sc => sc.CourseNameSnapshot == "OK course" && sc.CourseId == p.Courses[0].Id));
    }

    [PgFact]
    public async Task Concurrent_admissions_across_two_instances_get_unique_student_codes()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var a = Fx.InstanceA.CreateClient();
        var c = Fx.InstanceB.CreateClient();
        var tasks = Enumerable.Range(0, 30).Select(i => Admit(b, p, [p.Courses[0].Id], 0m, client: i % 2 == 0 ? a : c));
        var results = await Task.WhenAll(tasks);
        Assert.All(results, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));

        var students = await Task.WhenAll(results.Select(r => r.Content.ReadFromJsonAsync<StudentDetailResponse>(Json)));
        Assert.Equal(30, students.Select(s => s!.StudentCode).Distinct().Count());
        Assert.All(students, s => Assert.Equal($"STU-{s!.Id:D6}", s.StudentCode));
    }

    [PgFact]
    public async Task List_and_detail_report_payable_paid_and_due_ignoring_reversed_payments()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(10000);
        var s = await AdmitOk(b, p, [p.Courses[0].Id], 10m); // payable 9000
        await AddPayment(s.Id, b.Id, 2000, "1" + Random.Shared.NextInt64(100000000, 999999999));
        await AddPayment(s.Id, b.Id, 1500, "2" + Random.Shared.NextInt64(100000000, 999999999));
        await AddPayment(s.Id, b.Id, 4000, "3" + Random.Shared.NextInt64(100000000, 999999999), reversed: true);

        var detail = await GetStudent(s.Id);
        Assert.Equal(9000, detail.TotalPayable);
        Assert.Equal(3500, detail.TotalPaid);
        Assert.Equal(5500, detail.Due);
        Assert.Equal(3, detail.Payments.Count);
        Assert.Single(detail.Reversals);

        var list = await Client.GetFromJsonAsync<List<StudentListItem>>($"/students?search={Uri.EscapeDataString(s.Mobile)}", Json);
        var item = Assert.Single(list!, x => x.Id == s.Id);
        Assert.Equal(9000, item.TotalPayable);
        Assert.Equal(3500, item.TotalPaid);
        Assert.Equal(5500, item.Due);
    }

    [PgFact]
    public async Task Search_matches_name_and_mobile_case_insensitively_and_treats_wildcards_literally()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var token = "Zq" + Uniq();
        var mobile = "+8801" + Random.Shared.NextInt64(100000000, 999999999);
        var s1 = await AdmitOk(b, p, [p.Courses[0].Id], 0m, name: $"Rahim {token}", mobile: mobile);
        var s2 = await AdmitOk(b, p, [p.Courses[0].Id], 0m, name: $"Karim Other {Uniq()}");

        async Task<List<StudentListItem>> Search(string q)
            => (await Client.GetFromJsonAsync<List<StudentListItem>>($"/students?search={Uri.EscapeDataString(q)}", Json))!;

        var byName = await Search(token.ToUpperInvariant());
        Assert.Contains(byName, x => x.Id == s1.Id);
        Assert.DoesNotContain(byName, x => x.Id == s2.Id);

        var byMobile = await Search(mobile[3..]);
        Assert.Contains(byMobile, x => x.Id == s1.Id);

        Assert.Empty(await Search("%" + token));          // '%' is literal, not "match anything"
        Assert.Empty(await Search("Zq_" + token[2..]));   // '_' is literal, not "any char"
        var all = await Search("");
        Assert.Contains(all, x => x.Id == s1.Id);
        Assert.Contains(all, x => x.Id == s2.Id);
    }
}
