import { globSync, readFileSync } from 'node:fs'
import process from 'node:process'

const limit = 300
for (const path of globSync('{src,server}/**/*.{ts,tsx,js,jsx,css,sql}')) {
  const contents = readFileSync(path, 'utf8')
  const count = contents.split('\n').length - Number(contents.endsWith('\n'))
  if (count > limit) {
    process.stderr.write(`${path} has ${count} lines (limit ${limit}). Split it by responsibility.\n`)
    process.exitCode = 1
  }
}
