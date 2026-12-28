// Approximate straight-line distances in kilometres, rounded for comparison.
const routes: [string, string, number][] = [
  ['India Gate', 'Red Fort', 5], ['Bandra', 'Colaba', 16],
  ['Panaji', 'Margao', 28], ['Delhi', 'Meerut', 62], ['Mumbai', 'Pune', 120],
  ['Delhi', 'Agra', 180], ['Delhi', 'Jaipur', 235], ['Bengaluru', 'Chennai', 290],
  ['Mumbai', 'Ahmedabad', 440], ['Hyderabad', 'Chennai', 520], ['Mumbai', 'Bengaluru', 840],
  ['Delhi', 'Mumbai', 1150], ['Delhi', 'Kolkata', 1300], ['Mumbai', 'Kolkata', 1660],
  ['Delhi', 'Chennai', 1760], ['Delhi', 'Kochi', 2080], ['Srinagar', 'Kanyakumari', 2850],
]

export function journey(km: number) {
  const [from, to, distance] = routes.reduce((best, current) =>
    Math.abs(current[2] - km) < Math.abs(best[2] - km) ? current : best)
  const ratio = km / distance
  const comparison = ratio < 0.95 ? (ratio < 0.01 ? 'under 1%' : Math.round(ratio * 100) + '%') + ' of'
    : ratio <= 1.05 ? 'about' : (Math.round(ratio * 10) / 10) + '×'
  return { from, to, distance, comparison }
}
