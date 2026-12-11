// Checks the user guide pages against the mechanical rules of STYLE-GUIDE.md.
// Run from docs/: npm run check-guide. Prints file:line: problem, and exits 1 if it finds any.
import {readFileSync, readdirSync, existsSync} from 'fs';
import {join} from 'path';

const EN_DIR = 'docs/user-guide';
const FR_DIR = 'i18n/fr/docusaurus-plugin-content-docs/current/user-guide';
const TEMPLATES = 'docs/user-guide/_templates';
const TRANSLATIONS = '../frontend/translations/common';
const MAX_WORDS = 25;
const MAX_ADMONITIONS = 3;
// The intro shows the five admonitions and the formatting conventions themselves.
const INTRO = 'intro.md';
// Bold text that is not a portal label: the guide's own words and the language button codes.
const NOT_UI_LABELS = new Set(['Bold', 'Bold › Bold', 'Gras', 'Gras › Gras', 'See also', 'Voir aussi', 'EN', 'FR']);

const problems = [];
const report = (file, line, message) => problems.push(`${file}:${line}: ${message}`);

const listPages = (dir) => {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, {recursive: true})
        .filter((f) => f.endsWith('.md') && !f.split('/').some((part) => part.startsWith('_')))
        .sort();
};

const labelsOf = (lang) => {
    const values = new Set();
    const walk = (node) => {
        if (typeof node === 'string') values.add(node.replace(/<[^>]+>/g, '').trim());
        else if (node && typeof node === 'object') Object.values(node).forEach(walk);
    };
    walk(JSON.parse(readFileSync(join(TRANSLATIONS, `${lang}.json`), 'utf8')));
    return values;
};

// The lines of prose: no front matter, no code block, no inline code, no link target, no MDX comment.
const proseLines = (text) => {
    const lines = text.split('\n');
    const out = [];
    let inFrontMatter = lines[0] === '---';
    let inCode = false;
    lines.forEach((raw, i) => {
        if (inFrontMatter) {
            if (i > 0 && raw === '---') inFrontMatter = false;
            return;
        }
        if (raw.startsWith('```')) {
            inCode = !inCode;
            return;
        }
        if (inCode) return;
        const prose = raw
            .replace(/`[^`]*`/g, '')
            .replace(/!\[/g, '[')
            .replace(/\]\([^)]*\)/g, ']')
            .replace(/\{\/\*.*?\*\/\}/g, '')
            .replace(/<[^>]+>/g, '');
        out.push({n: i + 1, raw, prose});
    });
    return out;
};

const checkFrenchSpacing = (file, lines) => {
    for (const {n, prose} of lines) {
        if (/ [:;?!»]/.test(prose)) report(file, n, 'plain space before : ; ? ! or », use a non-breaking space (U+00A0)');
        if (/[^   ][;?!»]/.test(prose.replace(/https?:\S+/g, ''))) report(file, n, 'missing non-breaking space before ; ? ! or »');
        if (/« /.test(prose) || /«[^  ]/.test(prose)) report(file, n, 'missing non-breaking space after «');
    }
};

const checkSentences = (file, lines) => {
    for (const {n, prose} of lines) {
        if (/^\s*(#|\||:::)/.test(prose)) continue;
        const text = prose.replace(/^\s*(?:[-*]|\d+\.)\s+/, '');
        for (const sentence of text.split(/(?<=[.!?])\s+/)) {
            const words = sentence.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w)).length;
            if (words > MAX_WORDS) report(file, n, `sentence of ${words} words, ${MAX_WORDS} at most`);
        }
    }
};

const checkHeadingIds = (file, lines) => {
    for (const {n, raw} of lines) {
        if (/^## /.test(raw) && !/\{\/\* #[a-z0-9-]+ \*\/\}\s*$/.test(raw)) report(file, n, '## heading without an English ID {/* #id */}');
    }
};

const checkLabels = (file, lines, labels, lang) => {
    for (const {n, raw} of lines) {
        const line = raw.replace(/`[^`]*`/g, '');
        for (const [, bold] of line.matchAll(/\*\*([^*]+)\*\*/g)) {
            if (NOT_UI_LABELS.has(bold)) continue;
            for (const part of bold.split(' › ')) {
                if (!labels.has(part)) report(file, n, `bold "${part}" is not a label of ${lang}.json`);
            }
        }
    }
};

const checkAdmonitions = (file, lines) => {
    const count = lines.filter(({raw}) => /^:::(note|tip|info|warning|danger)\b/.test(raw)).length;
    if (count > MAX_ADMONITIONS) report(file, 1, `${count} admonitions, ${MAX_ADMONITIONS} at most per page`);
};

const enPages = listPages(EN_DIR);
const frPages = listPages(FR_DIR);
for (const page of enPages.filter((p) => !frPages.includes(p))) report(join(EN_DIR, page), 1, 'no French version');
for (const page of frPages.filter((p) => !enPages.includes(p))) report(join(FR_DIR, page), 1, 'no English version');

for (const [dir, pages, lang] of [[EN_DIR, enPages, 'en'], [FR_DIR, frPages, 'fr']]) {
    const labels = labelsOf(lang);
    for (const page of pages) {
        const file = join(dir, page);
        const lines = proseLines(readFileSync(file, 'utf8'));
        if (lang === 'fr') checkFrenchSpacing(file, lines);
        checkSentences(file, lines);
        checkHeadingIds(file, lines);
        if (page !== INTRO) {
            checkLabels(file, lines, labels, lang);
            checkAdmonitions(file, lines);
        }
    }
}

// The templates are written in French.
for (const page of readdirSync(TEMPLATES).filter((f) => f.endsWith('.md'))) {
    const file = join(TEMPLATES, page);
    const lines = proseLines(readFileSync(file, 'utf8'));
    checkFrenchSpacing(file, lines);
    checkHeadingIds(file, lines);
}

if (problems.length) {
    console.log(problems.join('\n'));
    console.log(`\n${problems.length} problem(s). The rules are in STYLE-GUIDE.md.`);
    process.exit(1);
}
console.log(`User guide OK: ${enPages.length} English and ${frPages.length} French pages checked.`);
