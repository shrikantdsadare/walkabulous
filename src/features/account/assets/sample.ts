// Synthetic fixture with a recorded zero, a missing day and two different goals.
export const sampleCsv = [
  'First Name,Last Name,Daily Step Goal,2026-02-02,2026-02-03,2026-02-04',
  'Mira,Rao,7000,0,8000,6000',
  'Sam,Das,5000,4000,,5000',
].join('\r\n')

export const sampleUrl = 'data:text/csv;charset=utf-8,' + encodeURIComponent(sampleCsv)
