export const formatBDT = (n: number) => `৳${new Intl.NumberFormat("en-IN").format(n)}`
