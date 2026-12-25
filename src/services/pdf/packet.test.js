/**
 * @file Tests of changing the packet of XML.
 */
import { expect, test } from 'vitest';
import { describePacket } from './packet.js';

const AT = '2026-12-25T04:12:00.123Z';
const PACKET = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" pdfaid:part="2"/>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" pdf:Keywords="old"
  xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Old</rdf:li></rdf:Alt></dc:title>
<dc:creator><rdf:Seq><rdf:li>One</rdf:li><rdf:li>Two</rdf:li></rdf:Seq></dc:creator>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;

const read = (/** @type {string | null} */ packet) => {
  const xml = new DOMParser().parseFromString(packet ?? '', 'application/xml');
  return (/** @type {string} */ name) =>
    [...xml.getElementsByTagName(name)].map(({ textContent }) => textContent?.trim());
};

test('changes only what is different', () => {
  const made = describePacket(PACKET, { title: 'Water & <air>', keywords: 'water, air' }, AT);
  const find = read(made);
  expect(find('dc:title')).toEqual(['Water & <air>']);
  expect(find('dc:creator')).toEqual(['OneTwo']);
  expect(find('pdf:Keywords')).toEqual(['water, air']);
  expect(find('dc:subject')).toEqual(['waterair']);
  expect(find('xmp:ModifyDate')).toEqual(['2026-12-25T04:12:00Z']);
  expect(made).toContain('pdfaid:part="2"');
  expect(made).toContain('<?xpacket end="w"?>');
  expect(made).not.toContain('old');
});

test('takes away what is empty', () => {
  const find = read(describePacket(PACKET, { title: '', author: '', keywords: '' }, AT));
  expect([...find('dc:title'), ...find('dc:creator'), ...find('pdf:Keywords')]).toEqual([]);
});

test('says when a packet cannot be read', () => {
  expect(describePacket('<x:xmpmeta', { title: 'A' }, AT)).toBeNull();
  expect(describePacket('<nothing/>', { title: 'A' }, AT)).toBeNull();
});
