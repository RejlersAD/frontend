// Writes the RAD Intelligence user guide (the in-app Help articles) as one Markdown reference document.
// Same content as the Help button, so the two never drift apart.
//
//   node scripts/export-radai-guide.mjs [output.md]
// Default output: ../Documents/RAD Intelligence/RAD_Intelligence_User_Guide.md
import { writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { RADAI_INTELLIGENCE_ARTICLES, RADAI_GUIDE_VERSION } from '../src/config/radaiIntelligenceHelp.js'

const here = dirname(fileURLToPath(import.meta.url))
const output = resolve(process.argv[2] || resolve(here, '../../Documents/RAD Intelligence/RAD_Intelligence_User_Guide.md'))
const images = []
const cell = text => String(text).replace(/\|/g, '\\|')

const lines = [
  '# RAD Intelligence: User Guide and Reference',
  '',
  `Version: ${RADAI_GUIDE_VERSION}. The same guide is in the app: open RAD Intelligence and press the Help (?) button.`,
  '',
  '## Contents',
  '',
  ...RADAI_INTELLIGENCE_ARTICLES.map((article, index) => `${index + 1}. [${article.title}](#${index + 1}-${article.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')})`),
  '',
]
RADAI_INTELLIGENCE_ARTICLES.forEach((article, index) => {
  lines.push(`## ${index + 1}. ${article.title}`, '', `*${article.summary}*`, '')
  for (const section of article.sections) {
    lines.push(`### ${section.heading}`, '')
    if (section.body) lines.push(section.body, '')
    if (section.image) {
      // Flow charts live in public/; copy each next to the document so the Markdown is self-contained.
      const name = basename(section.image.src)
      images.push([resolve(here, '../public', section.image.src.replace(/^\//, '')), name])
      lines.push(`![${section.image.alt}](images/${name})`, '')
    }
    if (section.steps?.length) lines.push(...section.steps.map(step => `- ${step}`), '')
    if (section.table) {
      lines.push(`| ${section.table.columns.map(cell).join(' | ')} |`, `| ${section.table.columns.map(() => '---').join(' | ')} |`)
      lines.push(...section.table.rows.map(row => `| ${row.map(cell).join(' | ')} |`), '')
    }
  }
})
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, lines.join('\n'), 'utf8')
if (images.length) {
  mkdirSync(resolve(dirname(output), 'images'), { recursive: true })
  for (const [from, name] of images) copyFileSync(from, resolve(dirname(output), 'images', name))
}
console.log(`Wrote ${output}`)
