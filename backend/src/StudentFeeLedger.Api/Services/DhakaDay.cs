namespace StudentFeeLedger.Api.Services;

/// <summary>
/// Maps a calendar day in Asia/Dhaka to the half-open UTC range [FromUtc, ToUtc) that covers it.
/// The conversion never touches the server's local time zone. Bangladesh is UTC+6 (the only DST was in 2009),
/// so if the tz database is missing from the host a fixed +06:00 offset is used.
/// </summary>
public static class DhakaDay
{
    public const string ZoneId = "Asia/Dhaka";
    private static readonly TimeZoneInfo Zone = Resolve();

    private static TimeZoneInfo Resolve()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById(ZoneId); }
        catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            return TimeZoneInfo.CreateCustomTimeZone(ZoneId, TimeSpan.FromHours(6), ZoneId, ZoneId);
        }
    }

    public static (DateTime FromUtc, DateTime ToUtc) RangeUtc(DateOnly date)
    {
        var start = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        var end = date.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        return (TimeZoneInfo.ConvertTimeToUtc(start, Zone), TimeZoneInfo.ConvertTimeToUtc(end, Zone));
    }
}
