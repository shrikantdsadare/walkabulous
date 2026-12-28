const scenes: Record<string, string> = {
  'Red Fort': 'Red Fort',
  Colaba: 'Gateway of India',
  Margao: 'Church of the Holy Spirit',
  Meerut: 'Martyrs’ Memorial',
  Pune: 'Shaniwar Wada',
  Agra: 'Taj Mahal',
  Jaipur: 'Hawa Mahal',
  Chennai: 'Marina Beach lighthouse',
  Ahmedabad: 'Atal Bridge',
  Bengaluru: 'Vidhana Soudha',
  Mumbai: 'Bandra–Worli Sea Link',
  Kolkata: 'Howrah Bridge',
  Kochi: 'Chinese fishing nets',
  Kanyakumari: 'Vivekananda Rock Memorial',
}

const photos = import.meta.glob<string>('../assets/*.jpg', { eager: true, import: 'default' })
const embedded = import.meta.glob<string>('../assets/*.jpg', { query: '?inline', import: 'default' })

export function postcard(destination: string) {
  const file = '../assets/' + destination.toLowerCase().replaceAll(' ', '-') + '.jpg'
  const caption = scenes[destination]
  const src = photos[file]
  const load = embedded[file]
  return src && caption && load ? { src, caption, load } : null
}
