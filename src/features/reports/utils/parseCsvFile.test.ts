import { expect, test } from 'vitest'
import { parseCsvFile } from './parseCsvFile'

test('account CSV sends only names, goals and recorded days without generated IDs', async () => {
  const csv = [
    'First Name,Last Name,Daily Step Goal,Total Steps,2024-02-29,2024-03-01,Email',
    'Ravi,Rao,0,900,,0,ignored',
    'Skip,Me,6000,6000,,,ignored',
    'Mina,Das,7800,900,900,,ignored',
  ].join('\r\n')
  expect(await parseCsvFile(new File([csv], 'walk.CSV'))).toEqual({
    skipped: 1,
    rows: [
      { name: 'Ravi Rao', goal: 10000, steps: { '2024-03-01': 0 } },
      { name: 'Mina Das', goal: 7800, steps: { '2024-02-29': 900 } },
    ],
  })
})

test('invalid text is rejected before it can change a name match', async () => {
  await expect(parseCsvFile(new File(['A\uFFFD'], 'bad.csv'))).rejects.toThrow('UTF-8')
})
