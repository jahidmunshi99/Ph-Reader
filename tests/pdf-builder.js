/**
 * @file Makes PDF files for the tests, so that no document of someone else is needed.
 */

/**
 * @typedef {object} PageSpec
 * @property {string[]} [lines] Lines of text from the top.
 * @property {[number, number]} [size] Width and height in points; A4 when left out.
 * @property {number} [rotate] 0, 90, 180 or 270.
 * @property {string} [link] An address; a link to it lies over the first line.
 * @property {boolean} [hasComment] Puts a red square, which is a comment, below the text.
 * @property {string} [layer] Name of a layer that holds the text.
 *
 * @typedef {object} Heading
 * @property {string} title Its words.
 * @property {number} page Page from 1.
 * @property {Heading[]} [children] Headings below it.
 */

const A4 = /** @type {[number, number]} */ ([595, 842]);

/**
 * Writes a text as a PDF string that can hold every character.
 *
 * @param {string} text The text.
 * @returns {string} A hexadecimal string in UTF-16.
 */
function textString(text) {
  const units = [...Array(text.length).keys()].map((index) =>
    text.charCodeAt(index).toString(16).padStart(4, '0'),
  );
  return `<feff${units.join('')}>`;
}

/**
 * Makes a PDF.
 *
 * @param {object} spec
 * @param {PageSpec[]} spec.pages The pages.
 * @param {Heading[]} [spec.outline] The headings.
 * @param {{ name: string, text: string }[]} [spec.attachments] Attached files.
 * @param {Record<string, string>} [spec.info] What the file says about itself, such as `Title`.
 * @param {string} [spec.packet] The packet of XML that says the same, in ASCII.
 * @returns {Buffer} The file.
 */
export function makePdf({ pages, outline = [], attachments = [], info = {}, packet }) {
  /** @type {string[]} */
  const objects = [];
  const add = (/** @type {string} */ body = '') => objects.push(body);
  const catalog = add();
  const tree = add();
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  /** @type {number[]} */
  const layers = [];
  const pageIds = pages.map(({ lines = [], size = A4, rotate = 0, link, layer, hasComment }) => {
    const [width, height] = size;
    const text = lines.map((line) => `(${line.replace(/[\\()]/g, '\\$&')}) Tj 0 -22 Td`).join('\n');
    const words = `BT /F1 14 Tf 56 ${height - 70} Td\n${text}\nET`;
    const content = layer ? `/OC /L1 BDC\n${words}\nEMC` : words;
    const group = layer && add(`<< /Type /OCG /Name ${textString(layer)} >>`);
    if (group) layers.push(group);
    const annotation =
      link &&
      add(
        `<< /Type /Annot /Subtype /Link /Rect [50 ${height - 76} 300 ${height - 50}] /Border [0 0 0] ` +
          `/A << /S /URI /URI (${link}) >> >>`,
      );
    const look = 'q 1 0 0 rg 0 0 200 200 re f Q';
    const square =
      hasComment &&
      add(
        `<< /Type /Annot /Subtype /Square /Rect [200 300 400 500] /F 4 /C [1 0 0] ` +
          `/AP << /N ${add(
            `<< /Type /XObject /Subtype /Form /BBox [0 0 200 200] /Length ${look.length} >>\n` +
              `stream\n${look}\nendstream`,
          )} 0 R >> >>`,
      );
    const onPage = [annotation, square].flatMap((id) => (id ? [`${id} 0 R`] : []));
    const stream = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    return add(
      `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${width} ${height}] /Rotate ${rotate} ` +
        `/Resources << /Font << /F1 ${font} 0 R >> ` +
        (group ? `/Properties << /L1 ${group} 0 R >> ` : '') +
        `>> /Contents ${stream} 0 R ${onPage.length > 0 ? `/Annots [${onPage.join(' ')}] ` : ''}>>`,
    );
  });
  objects[tree - 1] =
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`;

  const addHeadings = (/** @type {Heading[]} */ headings, /** @type {number} */ parent) => {
    const ids = headings.map(() => add());
    headings.forEach(({ title, page, children = [] }, index) => {
      const id = ids[index] ?? 0;
      const inner = children.length > 0 ? addHeadings(children, id) : null;
      objects[id - 1] =
        `<< /Title ${textString(title)} /Parent ${parent} 0 R ` +
        `/Dest [${pageIds[page - 1]} 0 R /XYZ 0 ${A4[1]} null] ` +
        (ids[index - 1] ? `/Prev ${ids[index - 1]} 0 R ` : '') +
        (ids[index + 1] ? `/Next ${ids[index + 1]} 0 R ` : '') +
        (inner
          ? `/First ${inner.first} 0 R /Last ${inner.last} 0 R /Count ${children.length} `
          : '') +
        '>>';
    });
    return { first: ids[0], last: ids.at(-1) };
  };
  let outlines = '';
  if (outline.length > 0) {
    const root = add();
    const { first, last } = addHeadings(outline, root);
    objects[root - 1] =
      `<< /Type /Outlines /First ${first} 0 R /Last ${last} 0 R /Count ${outline.length} >>`;
    outlines = `/Outlines ${root} 0 R `;
  }
  let extras = '';
  if (layers.length > 0) {
    const groups = layers.map((id) => `${id} 0 R`).join(' ');
    extras += `/OCProperties << /OCGs [${groups}] /D << /Order [${groups}] >> >> `;
  }
  if (attachments.length > 0) {
    const names = attachments.map(({ name, text }) => {
      const file = add(
        `<< /Type /EmbeddedFile /Length ${text.length} >>\nstream\n${text}\nendstream`,
      );
      const spec = add(
        `<< /Type /Filespec /F ${textString(name)} /UF ${textString(name)} /EF << /F ${file} 0 R >> >>`,
      );
      return `${textString(name)} ${spec} 0 R`;
    });
    extras += `/Names << /EmbeddedFiles << /Names [${names.join(' ')}] >> >> `;
  }
  if (packet) {
    const stream = add(
      `<< /Type /Metadata /Subtype /XML /Length ${packet.length} >>\nstream\n${packet}\nendstream`,
    );
    extras += `/Metadata ${stream} 0 R `;
  }
  const entries = Object.entries(info).map(([key, value]) => `/${key} ${textString(value)}`);
  const about = entries.length > 0 ? `/Info ${add(`<< ${entries.join(' ')} >>`)} 0 R ` : '';
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R ${outlines}${extras}>>`;

  let file = '%PDF-1.7\n';
  const offsets = objects.map((body, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) file += `${String(offset).padStart(10, '0')} 00000 n \n`;
  file += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R ${about}>>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(file, 'latin1');
}

/**
 * Makes a PDF whose pages say their own number.
 *
 * @param {number} count How many pages.
 * @param {string} [word] A word on every page.
 * @returns {Buffer} The file.
 */
export function numberedPdf(count, word = 'report') {
  return makePdf({
    pages: Array.from({ length: count }, (_, index) => ({
      lines: [`Page ${index + 1} of the ${word}`, 'The quick brown fox jumps over the lazy dog.'],
    })),
  });
}
