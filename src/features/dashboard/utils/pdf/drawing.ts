import { postcard } from '../postcards'
import mark from '../../../../shared/components/Logo/walkabulous.png?inline'
import { PageSizes, rgb, StandardFonts, type PDFDocument, type PDFImage, type PDFPage } from 'pdf-lib'

export const [width, height] = PageSizes.A4
export const ink = rgb(.09, .11, .2)
export const muted = rgb(.32, .36, .45)
export const purple = rgb(.36, .24, .87)
export const mint = rgb(.04, .47, .37)
export const orange = rgb(.73, .28, .05)
export const paper = rgb(1, 1, 1)
export const tint = rgb(.94, .93, 1)
export const grey = rgb(.96, .97, .99)
export const rule = rgb(.87, .89, .93)

export async function resources(doc: PDFDocument) {
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const characters = new Set(bold.getCharacterSet())
  const images = new Map<string, PDFImage>()

  // Let the browser shape scripts outside WinAnsi, including conjuncts and combining marks.
  async function image(label: string, light: boolean) {
    const key = JSON.stringify([label, light])
    const cached = images.get(key)
    if (cached) return cached
    await document.fonts.ready
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Cannot render member names')
    const font = 'bold 72px sans-serif'
    ctx.font = font
    canvas.width = Math.ceil(ctx.measureText(label).width) + 24
    canvas.height = 144
    ctx.font = font
    ctx.fillStyle = light ? '#ffffff' : '#171c33'
    ctx.fillText(label, 12, 96)
    const result = await doc.embedPng(canvas.toDataURL())
    images.set(key, result)
    return result
  }
  async function destination(city: string) {
    const scene = postcard(city)
    if (!scene) return
    const cached = images.get(scene.src)
    if (cached) return cached
    const photo = await doc.embedJpg(await scene.load())
    images.set(scene.src, photo)
    return photo
  }
  return { normal, bold, characters, image, destination, logo: await doc.embedPng(mark) }
}

export function drawing(page: PDFPage, fonts: Awaited<ReturnType<typeof resources>>) {
  const h = page.getHeight()
  function box(x: number, top: number, w: number, size: number, color = grey) {
    page.drawRectangle({ x, y: h - top - size, width: w, height: size, color })
  }

  function text(value: string, x: number, baseline: number, size = 10, color = ink,
    bold = false, max = width, right = false) {
    const font = bold ? fonts.bold : fonts.normal
    const length = font.widthOfTextAtSize(value, size)
    const scale = Math.min(1, max / (length || 1))
    page.drawText(value, { x: right ? x - length * scale : x, y: h - baseline, size: size * scale, font, color })
  }

  async function name(value: string, x: number, baseline: number, size: number, max: number, light = false) {
    const label = value.replace(/\s+/g, ' ').trim()
    const supported = Array.from(label).every(c => fonts.characters.has(c.codePointAt(0)!))
    const img = supported ? null : await fonts.image(label, light)
    const length = img ? img.width * size / 72 : fonts.bold.widthOfTextAtSize(label, size)
    if (size === 9 && length > max * 1.15) {
      const letters = [...new Intl.Segmenter().segment(label)].map(part => part.segment)
      const mid = Math.ceil(letters.length / 2)
      await name(letters.slice(0, mid).join(''), x, baseline - 4, 7.2, max, light)
      await name(letters.slice(mid).join(''), x, baseline + 4, 7.2, max, light)
      return
    }
    if (!img) {
      text(label, x, baseline, size, light ? paper : ink, true, max)
      return
    }
    const scale = Math.min(size / 72, max / img.width)
    page.drawImage(img, { x, y: h - baseline - 48 * scale, ...img.scale(scale) })
  }

  function logo(x: number, top: number, size: number) {
    page.drawImage(fonts.logo, { x, y: h - top - size, width: size, height: size })
  }

  async function destination(city: string, x: number, top: number, size: number) {
    const photo = await fonts.destination(city)
    if (photo) page.drawImage(photo, { x, y: h - top - size, width: size, height: size })
  }

  return { text, box, name, logo, destination, height: h, width: page.getWidth() }
}

export type Pen = ReturnType<typeof drawing>
