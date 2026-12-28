import { postcard } from './postcards'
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

test('all India routes have matching local artwork for the dashboard and PDF', async () => {
  const destinations = new Set<string>()
  for (const km of [5, 16, 28, 62, 120, 180, 235, 290, 440, 520, 840, 1150, 1300, 1660, 1760, 2080, 2850]) {
    const scene = postcard(journey(km).to)
    expect(await scene?.load()).toMatch(/^data:image\/jpeg;base64,/)
    destinations.add(scene!.src)
  }
  expect(destinations.size).toBe(14)
})
