namespace StudentFeeLedger.Api.Services;

public record FeeLine(int Fee, int Discount)
{
    public int Payable => Fee - Discount;
}

public static class FeeCalculator
{
    /// <summary>
    /// Total discount = round-half-up(totalFee × percent / 100), in exact integer arithmetic
    /// (percent is held as hundredths, so there is no floating-point error).
    ///
    /// Allocation across courses (largest remainder method, deterministic):
    /// 1. Each course gets floor(fee × percent / 100).
    /// 2. The leftover Taka (total discount − sum of floors) is given one each to the courses
    ///    with the largest fractional remainders; ties go to the earlier course in the given order
    ///    (callers pass courses ordered by course id).
    /// The parts therefore always sum exactly to the total discount, and no course's discount
    /// can exceed its fee.
    /// </summary>
    public static (int TotalFee, int TotalDiscount, FeeLine[] Lines) Calculate(IReadOnlyList<int> fees, decimal discountPercent)
    {
        long bp = (long)(discountPercent * 100m);        // hundredths of a percent, 0..10000
        const long Den = 10_000;
        long totalFee = fees.Sum(f => (long)f);
        long totalDiscount = (totalFee * bp + Den / 2) / Den;   // half up (all values non-negative)

        var discounts = new long[fees.Count];
        var remainders = new long[fees.Count];
        for (var i = 0; i < fees.Count; i++)
        {
            var num = fees[i] * bp;
            discounts[i] = num / Den;
            remainders[i] = num % Den;
        }

        var leftover = totalDiscount - discounts.Sum();
        var order = Enumerable.Range(0, fees.Count)
            .Where(i => remainders[i] > 0)
            .OrderByDescending(i => remainders[i]).ThenBy(i => i)
            .Take((int)leftover);
        foreach (var i in order) discounts[i]++;

        var lines = fees.Select((f, i) => new FeeLine(f, (int)discounts[i])).ToArray();
        return ((int)totalFee, (int)totalDiscount, lines);
    }
}
