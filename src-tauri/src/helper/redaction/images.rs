//! Takes parts out of pictures. Their pixels get another value; nothing is only covered.

use jpeg_encoder::{ColorType, Encoder};
use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfStream,
    StreamDecodeLevel,
};

use super::Trouble;
use super::letters::number;
use super::shapes::{Area, Matrix, around};

/// How well a new JPEG keeps the picture, from 1 to 100.
const QUALITY: u8 = 92;
/// The largest picture in bytes, when it is not compressed.
const LARGEST: usize = 1 << 30;
/// Pixels at the edge of a part, where a JPEG mixes them with those around it.
const JPEG_EDGE: usize = 16;
/// What is left of a black pixel in a JPEG is not lighter than this.
const JPEG_BLACK: u8 = 40;

/// The pixels of a picture.
struct Pixels {
    data: Vec<u8>,
    width: usize,
    height: usize,
    /// Bits of each pixel.
    depth: usize,
    /// Bytes of each row.
    row: usize,
    is_jpeg: bool,
}

/// The columns and rows of a part: from, and up to but without.
type Part = [usize; 4];

/// Makes a copy of a picture without the areas. `matrix` leads from the unit square, which the
/// picture fills, to the page.
pub(super) fn clean(
    pdf: &QPdf,
    picture: &QPdfStream,
    colors: Option<&QPdfDictionary>,
    matrix: Matrix,
    areas: &[Area],
) -> Result<QPdfStream, Trouble> {
    let about = picture.get_dictionary();
    let mut pixels = Pixels::of(picture, colors)?;
    for part in pixels.parts(matrix, areas)? {
        pixels.empty(part);
    }
    let copy = pixels.write(pdf)?;
    let to = copy.get_dictionary();
    // What can hold the old picture or words about it is left out.
    for key in about.keys() {
        let keeps = matches!(
            key.as_str(),
            "/ImageMask" | "/ColorSpace" | "/BitsPerComponent" | "/Decode" | "/Interpolate"
        );
        if let Some(value) = about.get(&key).filter(|_| keeps) {
            to.set(&key, value);
        }
    }
    to.set("/Type", pdf.new_name("/XObject"));
    to.set("/Subtype", pdf.new_name("/Image"));
    for (key, value) in [("/Width", pixels.width), ("/Height", pixels.height)] {
        let value = i64::try_from(value).map_err(|_| Trouble)?;
        to.set(key, pdf.new_integer(value));
    }
    for key in ["/SMask", "/Mask"] {
        let Some(mask) = about.get(key) else { continue };
        match mask.get_type() {
            QPdfObjectType::Stream => {
                let mask = clean(pdf, &mask.into(), None, matrix, areas)?;
                to.set(key, mask.into_indirect());
            }
            // Colours that are not drawn.
            QPdfObjectType::Array => to.set(key, mask),
            _ => {}
        }
    }
    Ok(copy)
}

/// Whether a picture still shows something in the areas.
pub(super) fn shows(
    picture: &QPdfStream,
    colors: Option<&QPdfDictionary>,
    matrix: Matrix,
    areas: &[Area],
) -> Result<bool, Trouble> {
    let pixels = Pixels::of(picture, colors)?;
    let parts = pixels.parts(matrix, areas)?;
    Ok(parts.into_iter().any(|part| !pixels.is_empty(part)))
}

impl Pixels {
    fn of(picture: &QPdfStream, colors: Option<&QPdfDictionary>) -> Result<Self, Trouble> {
        let about = picture.get_dictionary();
        let size = |key: &str| {
            let size = number(&about, key).filter(|size| (1.0..=65_535.0).contains(size));
            size.map(|size| size as usize).ok_or(Trouble)
        };
        let (width, height) = (size("/Width")?, size("/Height")?);
        let filters = filters(&about)?;
        let is_jpeg = filters.last().is_some_and(|filter| filter == "/DCTDecode");
        let is_known = filters.iter().all(|filter| {
            matches!(
                filter.as_str(),
                "/FlateDecode"
                    | "/LZWDecode"
                    | "/ASCIIHexDecode"
                    | "/ASCII85Decode"
                    | "/RunLengthDecode"
                    | "/DCTDecode"
            )
        });
        if !is_known {
            return Err(Trouble);
        }
        let data = picture
            .get_data(StreamDecodeLevel::All)
            .map_err(|_| Trouble)?;
        if data.is_empty() || data.len() > LARGEST {
            return Err(Trouble);
        }
        let data = data.as_ref().to_vec();
        let depth = if is_jpeg {
            // The JPEG itself decides it.
            let values = data.len() / (width * height);
            if data.len() != width * height * values {
                return Err(Trouble);
            }
            values * 8
        } else if about.get("/ImageMask").is_some_and(|is_mask| {
            is_mask.get_type() == QPdfObjectType::Boolean && is_mask.as_bool()
        }) {
            1
        } else {
            let bits = number(&about, "/BitsPerComponent").ok_or(Trouble)?;
            if ![1.0, 2.0, 4.0, 8.0, 16.0].contains(&bits) {
                return Err(Trouble);
            }
            let space = about.get("/ColorSpace").ok_or(Trouble)?;
            bits as usize * values(&space, colors).ok_or(Trouble)?
        };
        let row = (width * depth).div_ceil(8);
        if data.len() < row * height {
            return Err(Trouble);
        }
        Ok(Self {
            data,
            width,
            height,
            depth,
            row,
            is_jpeg,
        })
    }

    /// Finds the pixels of the areas. When the picture is not straight on the page these are more
    /// than needed.
    fn parts(&self, matrix: Matrix, areas: &[Area]) -> Result<Vec<Part>, Trouble> {
        let back = matrix.back().ok_or(Trouble)?;
        let place = |value: f64, size: usize| (value.max(0.0) as usize).min(size);
        let parts = areas.iter().map(|area| {
            let [left, bottom, right, top] = around(&back.corners(*area));
            let (width, height) = (self.width as f64, self.height as f64);
            [
                place((left * width - 0.01).floor(), self.width),
                place(((1.0 - top) * height - 0.01).floor(), self.height),
                place((right * width + 0.01).ceil(), self.width),
                place(((1.0 - bottom) * height + 0.01).ceil(), self.height),
            ]
        });
        Ok(parts
            .filter(|[left, top, right, bottom]| left < right && top < bottom)
            .collect())
    }

    fn empty(&mut self, [left, top, right, bottom]: Part) {
        let (from, to) = (left * self.depth, right * self.depth);
        for row in self.data.chunks_exact_mut(self.row).take(bottom).skip(top) {
            let mut bit = from;
            while bit < to {
                if bit % 8 == 0 && to - bit >= 8 {
                    let end = to / 8;
                    row[bit / 8..end].fill(0);
                    bit = end * 8;
                } else {
                    row[bit / 8] &= !(0x80 >> (bit % 8));
                    bit += 1;
                }
            }
        }
    }

    fn is_empty(&self, [mut left, mut top, mut right, mut bottom]: Part) -> bool {
        let mut darkest = 0;
        if self.is_jpeg {
            darkest = JPEG_BLACK;
            left += if left > 0 { JPEG_EDGE } else { 0 };
            top += if top > 0 { JPEG_EDGE } else { 0 };
            right -= if right < self.width {
                JPEG_EDGE.min(right)
            } else {
                0
            };
            bottom -= if bottom < self.height {
                JPEG_EDGE.min(bottom)
            } else {
                0
            };
        }
        // Whole bytes are enough to find out.
        let (from, to) = ((left * self.depth).div_ceil(8), right * self.depth / 8);
        let rows = self.data.chunks_exact(self.row).take(bottom).skip(top);
        from >= to
            || rows
                .into_iter()
                .all(|row| row[from..to].iter().all(|value| *value <= darkest))
    }

    fn write(&self, pdf: &QPdf) -> Result<QPdfStream, Trouble> {
        let color = match self.depth {
            8 => ColorType::Luma,
            24 => ColorType::Rgb,
            // Four colours can be kept in more than one way, so they are not made a JPEG again.
            _ => return Ok(pdf.new_stream(&self.data)),
        };
        if !self.is_jpeg {
            return Ok(pdf.new_stream(&self.data));
        }
        let size = |size: usize| u16::try_from(size).map_err(|_| Trouble);
        let mut file = Vec::new();
        Encoder::new(&mut file, QUALITY)
            .encode(&self.data, size(self.width)?, size(self.height)?, color)
            .map_err(|_| Trouble)?;
        let stream = pdf.new_stream([]);
        stream.replace_data(file, pdf.new_name("/DCTDecode"), pdf.new_null());
        Ok(stream)
    }
}

fn filters(about: &QPdfDictionary) -> Result<Vec<String>, Trouble> {
    let Some(filter) = about.get("/Filter") else {
        return Ok(Vec::new());
    };
    match filter.get_type() {
        QPdfObjectType::Null => Ok(Vec::new()),
        QPdfObjectType::Name => Ok(vec![filter.as_name()]),
        QPdfObjectType::Array => QPdfArray::from(filter)
            .iter()
            .map(|filter| {
                let is_name = filter.get_type() == QPdfObjectType::Name;
                is_name.then(|| filter.as_name()).ok_or(Trouble)
            })
            .collect(),
        _ => Err(Trouble),
    }
}

/// How many values a pixel has.
fn values(space: &QPdfObject, colors: Option<&QPdfDictionary>) -> Option<usize> {
    if space.get_type() == QPdfObjectType::Name {
        return match space.as_name().as_str() {
            "/DeviceGray" | "/CalGray" => Some(1),
            "/DeviceRGB" | "/CalRGB" => Some(3),
            "/DeviceCMYK" => Some(4),
            // One that the page has given a name. It is not looked up twice.
            other => values(&colors?.get(other)?, None),
        };
    }
    if space.get_type() != QPdfObjectType::Array {
        return None;
    }
    let parts = QPdfArray::from(space.clone());
    let kind = parts
        .get(0)
        .filter(|kind| kind.get_type() == QPdfObjectType::Name)?;
    match kind.as_name().as_str() {
        "/CalGray" | "/Indexed" | "/Separation" | "/DeviceGray" => Some(1),
        "/CalRGB" | "/Lab" | "/DeviceRGB" => Some(3),
        "/DeviceCMYK" => Some(4),
        "/DeviceN" => {
            let names = parts.get(1)?;
            (names.get_type() == QPdfObjectType::Array).then(|| QPdfArray::from(names).len())
        }
        "/ICCBased" => {
            let profile = parts
                .get(1)
                .filter(|profile| profile.get_type() == QPdfObjectType::Stream)?;
            let about = QPdfStream::from(profile).get_dictionary();
            number(&about, "/N").map(|values| values as usize)
        }
        _ => None,
    }
}

/// Makes a picture of its own from one that is in the content of a page.
pub(super) fn from_content(pdf: &QPdf, about: &[(String, QPdfObject)], data: &[u8]) -> QPdfStream {
    let stream = pdf.new_stream(data);
    let to = stream.get_dictionary();
    for (key, value) in about {
        let key = match key.as_str() {
            "/BPC" => "/BitsPerComponent",
            "/CS" => "/ColorSpace",
            "/D" => "/Decode",
            "/DP" => "/DecodeParms",
            "/F" => "/Filter",
            "/H" => "/Height",
            "/IM" => "/ImageMask",
            "/I" => "/Interpolate",
            "/W" => "/Width",
            "/L" | "/Length" => continue,
            other => other,
        };
        if value.get_type() == QPdfObjectType::Name {
            to.set(key, pdf.new_name(long_name(&value.as_name())));
        } else {
            if value.get_type() == QPdfObjectType::Array {
                let mut list = QPdfArray::from(value.clone());
                for at in 0..list.len() {
                    let item = list.get(at);
                    let item = item.filter(|item| item.get_type() == QPdfObjectType::Name);
                    if let Some(item) = item {
                        list.set(at, pdf.new_name(long_name(&item.as_name())));
                    }
                }
            }
            to.set(key, value);
        }
    }
    stream
}

fn long_name(name: &str) -> &str {
    match name {
        "/G" => "/DeviceGray",
        "/RGB" => "/DeviceRGB",
        "/CMYK" => "/DeviceCMYK",
        "/I" => "/Indexed",
        "/AHx" => "/ASCIIHexDecode",
        "/A85" => "/ASCII85Decode",
        "/LZW" => "/LZWDecode",
        "/Fl" => "/FlateDecode",
        "/RL" => "/RunLengthDecode",
        "/CCF" => "/CCITTFaxDecode",
        "/DCT" => "/DCTDecode",
        other => other,
    }
}
