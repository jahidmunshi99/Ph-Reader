/**
 * @file Pictures: which photos keep their bytes, and how pixels are separated.
 */
import { describe, expect, it } from 'vitest';
import { readJpeg, split, typeOf } from './pictures.js';

/**
 * Makes one part of a JPEG file.
 *
 * @param {number} marker Which part.
 * @param {number[]} content What is in it.
 * @returns {number[]} The bytes.
 */
const part = (marker, content) => [0xff, marker, 0, content.length + 2, ...content];
const letters = (/** @type {string} */ text) => [...text].map((letter) => letter.charCodeAt(0));

/**
 * Makes the beginning of a photo of 640 by 480 pixels.
 *
 * @param {number[]} before Parts before its size.
 * @param {number} [colors] Values for each pixel.
 * @returns {Uint8Array<ArrayBuffer>} The file.
 */
const photo = (before, colors = 3) =>
  new Uint8Array([
    ...[0xff, 0xd8],
    ...before,
    ...part(0xc0, [8, 480 >> 8, 480 & 255, 640 >> 8, 640 & 255, colors, 1, 0x22, 0]),
  ]);

/**
 * Makes what a camera writes about how it was held.
 *
 * @param {number} orientation 1 is upright.
 * @returns {number[]} The part.
 */
const camera = (orientation) => [
  ...part(0xe1, [
    ...letters('Exif\0\0MM'),
    ...[0, 42, 0, 0, 0, 8, 0, 1],
    ...[1, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0],
  ]),
];

describe('photos', () => {
  it('keep their bytes when every PDF program shows them right', () => {
    const size = { width: 640, height: 480, isGray: false };
    expect(readJpeg(photo([]))).toEqual(size);
    expect(readJpeg(photo(camera(1)))).toEqual(size);
    expect(readJpeg(photo(part(0xe2, letters('ICC_PROFILE\0\x01\x01 sRGB'))))).toEqual(size);
    expect(readJpeg(photo([], 1))).toEqual({ ...size, isGray: true });
  });

  it('are stored again when they are turned, in other colours, or not complete', () => {
    expect(readJpeg(photo(camera(6)))).toBeNull();
    expect(readJpeg(photo(part(0xe2, letters('ICC_PROFILE\0\x01\x01 Display P3'))))).toBeNull();
    expect(readJpeg(photo([], 4))).toBeNull();
    expect(readJpeg(photo([]).slice(0, 8))).toBeNull();
    // The camera part points outside itself.
    expect(readJpeg(photo(part(0xe1, letters('Exif\0\0MM\0*\0\0\x7f\x7f'))))).toBeNull();
  });
});

it('knows files by their first bytes and not by their names', () => {
  const type = (/** @type {string} */ text) => typeOf(new Uint8Array(letters(text)));
  expect(type('\x89PNG\r\n')).toBe('image/png');
  expect(type('\xff\xd8\xff\xe0')).toBe('image/jpeg');
  expect(type('RIFF\n\0\0\0WEBPVP8 ')).toBe('image/webp');
  expect(type('<svg xmlns=')).toBeNull();
  expect(type('')).toBeNull();
});

it('separates colours from how much is seen', () => {
  const full = split(new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]));
  expect([...full.colors]).toEqual([1, 2, 3, 4, 5, 6]);
  expect(full.alpha).toBeNull();
  const half = split(new Uint8ClampedArray([1, 2, 3, 128, 4, 5, 6, 255]));
  expect([...(half.alpha ?? [])]).toEqual([128, 255]);
});
