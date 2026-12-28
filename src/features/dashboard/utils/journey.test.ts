import { expect, test } from 'vitest'
import { journey } from './journey'
import { summarize } from './metrics'

test('converts steps to the nearest India route using a 75 cm stride', () => {
  const { km } = summarize([60000, 100000], 2)
  expect(journey(km)).toEqual({
    from: 'Mumbai', to: 'Pune', distance: 120, comparison: 'about',
  })
})

test('small distances show partial progress without claiming a completed trip', () => {
  expect(journey(0.001).comparison).toBe('under 1% of')
  expect(journey(2.5)).toMatchObject({ comparison: '50% of', distance: 5 })
})

test('long periods show multiples of the longest available route', () => {
  expect(journey(5700)).toMatchObject({
    from: 'Srinagar', to: 'Kanyakumari', comparison: '2×',
  })
})
