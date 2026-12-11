using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Tests;

/// <summary>Pure unit tests (no database).</summary>
public class FeeCalculatorTests
{
    [Fact]
    public void Thousand_at_12_35_percent_is_124()
    {
        var (fee, discount, lines) = FeeCalculator.Calculate([1000], 12.35m);
        Assert.Equal(1000, fee);
        Assert.Equal(124, discount);
        Assert.Equal(124, lines[0].Discount);
        Assert.Equal(876, lines[0].Payable);
    }

    [Fact]
    public void SevenThousandTwo_at_10_5_percent_is_735()
    {
        var (_, discount, _) = FeeCalculator.Calculate([7002], 10.5m);
        Assert.Equal(735, discount); // 735.21
    }

    [Theory]
    [InlineData(5, 10, 1)]      // 0.5  -> 1
    [InlineData(25, 10, 3)]     // 2.5  -> 3
    [InlineData(1, 50, 1)]      // 0.5  -> 1
    [InlineData(1, 49.99, 0)]   // 0.4999 -> 0
    [InlineData(1, 50.01, 1)]   // 0.5001 -> 1
    [InlineData(3, 50, 2)]      // 1.5  -> 2
    [InlineData(1000, 0, 0)]
    [InlineData(1000, 100, 1000)]
    public void Exact_half_rounds_up(int fee, decimal percent, int expected)
    {
        Assert.Equal(expected, FeeCalculator.Calculate([fee], percent).TotalDiscount);
    }

    [Fact]
    public void Course_discounts_always_sum_to_total_and_never_exceed_fee()
    {
        var rng = new Random(12345);
        for (var iter = 0; iter < 5000; iter++)
        {
            var n = rng.Next(1, 8);
            var fees = Enumerable.Range(0, n).Select(_ => rng.Next(0, 50_000)).ToList();
            var percent = rng.Next(0, 10_001) / 100m;

            var (totalFee, totalDiscount, lines) = FeeCalculator.Calculate(fees, percent);

            Assert.Equal(fees.Sum(), totalFee);
            Assert.Equal(totalDiscount, lines.Sum(l => l.Discount));
            Assert.All(lines, l => Assert.InRange(l.Discount, 0, l.Fee));
            Assert.Equal(totalFee - totalDiscount, lines.Sum(l => l.Payable));
        }
    }

    [Fact]
    public void Allocation_for_400_and_600_at_12_35_gives_leftover_to_largest_remainder()
    {
        // 400 -> 49.40, 600 -> 74.10; total 123.50 -> 124. Floors 49 + 74 = 123, so 1 leftover goes to .40.
        var (_, total, lines) = FeeCalculator.Calculate([400, 600], 12.35m);
        Assert.Equal(124, total);
        Assert.Equal([50, 74], lines.Select(l => l.Discount).ToArray());
    }

    [Fact]
    public void Ties_go_to_the_earlier_course_deterministically()
    {
        // Three 1-Taka courses at 50%: total round(1.5) = 2, every remainder is equal (0.5).
        var first = FeeCalculator.Calculate([1, 1, 1], 50m);
        Assert.Equal(2, first.TotalDiscount);
        Assert.Equal([1, 1, 0], first.Lines.Select(l => l.Discount).ToArray());

        for (var i = 0; i < 20; i++)
        {
            var again = FeeCalculator.Calculate([1, 1, 1], 50m);
            Assert.Equal(first.Lines, again.Lines);
        }
    }

    [Fact]
    public void Largest_remainder_beats_course_order()
    {
        // 10 -> 1.50 (rem .50), 7 -> 1.05 (rem .05); total 2.55 -> 3, one leftover.
        var a = FeeCalculator.Calculate([10, 7], 15m);
        Assert.Equal([2, 1], a.Lines.Select(l => l.Discount).ToArray());
        var b = FeeCalculator.Calculate([7, 10], 15m);
        Assert.Equal([1, 2], b.Lines.Select(l => l.Discount).ToArray());
    }
}
