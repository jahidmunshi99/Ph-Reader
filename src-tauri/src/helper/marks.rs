//! Marks and comments on pages, and the changes a person makes to them. In step with `markSchema`
//! and `Operation` in `src/services/native/marks.js`.
//!
//! All places are in the units of the page (1/72 inch, from the lower left corner), before the page
//! is turned.

use serde::{Deserialize, Serialize};

/// The beginning of the ids of marks that PhReader made. It draws them itself, so it can change
/// how they look.
pub const OWN_ID: &str = "phr-";

/// The most of anything in one mark. A drawing of an hour has fewer points.
const MOST: usize = 200_000;
/// The largest coordinate; the largest page of a PDF is 14,400.
const FARTHEST: f64 = 100_000.0;

/// Left, bottom, right and top.
pub type Rect = [f64; 4];

/// What a mark is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    /// A marker colour under words.
    Highlight,
    /// A line below words.
    Underline,
    /// A line through words.
    StrikeThrough,
    /// A sign that holds a comment.
    Note,
    /// Words on the page.
    TextBox,
    /// Lines drawn by hand.
    Drawing,
    /// A box.
    Rectangle,
    /// An ellipse.
    Ellipse,
    /// A straight line.
    Line,
    /// A line with a head at its end.
    Arrow,
    /// A word in a frame, such as "Approved".
    Stamp,
    /// A picture, only in the content of a page.
    Image,
    /// A surface that lies over what is on the page, only in its content.
    Cover,
    /// Something other apps make that is shown but not changed, except for its comments.
    Other,
    /// Something that is not shown, such as a 3D model.
    Hidden,
}

/// The fonts for words on a page, which every PDF program has.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Font {
    /// Helvetica.
    #[default]
    Sans,
    /// Times.
    Serif,
    /// Courier.
    Mono,
}

/// An answer to a comment.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reply {
    /// Unique in the document.
    pub id: String,
    /// Who wrote it; can be empty.
    pub author: String,
    /// When, as in `2026-12-23T10:12:00Z`; empty when it is not known.
    pub created: String,
    /// What was written.
    pub text: String,
}

/// One mark with its comments.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Mark {
    /// Unique in the document.
    pub id: String,
    /// Name of its object as PDF.js writes it, such as `12R`, which changes when a file is saved.
    #[serde(default)]
    pub object: Option<String>,
    /// Page from 1.
    pub page: u32,
    /// How often the page is turned to the right by a quarter when it is shown. Only read.
    #[serde(default)]
    pub turns: u32,
    /// What it is.
    pub kind: Kind,
    /// The space it takes.
    pub rect: Rect,
    /// For marks on words: a box for each line, as the corners top left, top right, bottom left and
    /// bottom right.
    #[serde(default)]
    pub quads: Vec<[f64; 8]>,
    /// For drawings: x and y of every point, for each stroke.
    #[serde(default)]
    pub strokes: Vec<Vec<f64>>,
    /// For lines and arrows: x and y of the beginning and the end.
    #[serde(default)]
    pub line: Option<[f64; 4]>,
    /// As in `#ffe36e`.
    pub color: String,
    /// Width of its lines.
    #[serde(default)]
    pub width: f64,
    /// The colour inside a rectangle or ellipse, when it has one.
    #[serde(default)]
    pub fill: Option<String>,
    /// The font of a text box.
    #[serde(default)]
    pub font: Font,
    /// Whether its words are bold.
    #[serde(default)]
    pub is_bold: bool,
    /// Whether its words lean.
    #[serde(default)]
    pub is_italic: bool,
    /// Which picture an image shows.
    #[serde(default)]
    pub image: Option<String>,
    /// Size of the words of a text box or stamp.
    #[serde(default)]
    pub font_size: f64,
    /// The words of a text box, broken into the lines that are drawn, or the word of a stamp.
    #[serde(default)]
    pub lines: Vec<String>,
    /// How wide the word of a stamp is, to draw it in the middle.
    #[serde(default)]
    pub text_width: f64,
    /// The comment, or the words of a text box.
    pub text: String,
    /// Who made it; can be empty.
    pub author: String,
    /// When, as in [`Reply::created`].
    pub created: String,
    /// The answers, the oldest first.
    #[serde(default)]
    pub replies: Vec<Reply>,
    /// Whether it was marked as done.
    #[serde(default)]
    pub is_resolved: bool,
    /// Whether its author does not want it to be changed.
    #[serde(default)]
    pub is_locked: bool,
    /// For a text box in the content of a page: the words of the page that it stands for.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub replaces: Option<Replaced>,
    /// The words of such a text box in the font of the old ones. Without this they have [`Self::font`].
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub own: Option<OwnWords>,
}

/// Words of a page that others stand for.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Replaced {
    /// A narrow band through all of their letters and no others.
    pub area: Rect,
}

/// Words in a font of the file, which can have other numbers for its letters than any other font.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OwnWords {
    /// For each line the numbers of its letters. Those below zero are free space, in thousandths of the
    /// size of the letters.
    pub lines: Vec<Vec<i32>>,
}

/// One change. The interface keeps them in a list, where undo takes the last one away again.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    tag = "type",
    deny_unknown_fields
)]
pub enum Operation {
    /// Puts a new mark on a page.
    Add {
        /// The mark. Its replies are ignored.
        mark: Mark,
    },
    /// Changes how a mark of PhReader looks and what it says.
    Change {
        /// The mark as it is afterwards.
        mark: Mark,
        /// When.
        at: String,
    },
    /// Changes the comment of any mark.
    SetText {
        /// The mark.
        id: String,
        /// The new comment.
        text: String,
        /// When.
        at: String,
    },
    /// Takes a mark away, with everything that was answered.
    Remove {
        /// The mark.
        id: String,
    },
    /// Answers a comment.
    AddReply {
        /// The mark.
        id: String,
        /// The answer.
        reply: Reply,
    },
    /// Takes an answer away.
    RemoveReply {
        /// The mark.
        id: String,
        /// The answer.
        reply_id: String,
    },
    /// Marks a comment as done, or opens it again.
    SetResolved {
        /// The mark.
        id: String,
        /// Whether it is done.
        is_resolved: bool,
        /// Who says so.
        author: String,
        /// When.
        at: String,
        /// Id for the entry in the file.
        state_id: String,
    },
}

impl Mark {
    /// Tells if PhReader made it.
    pub fn is_own(&self) -> bool {
        self.id.starts_with(OWN_ID)
    }

    /// Finds what is wrong with a mark that is to be written.
    pub fn fault(&self) -> Option<&'static str> {
        let numbers = self
            .rect
            .iter()
            .chain(self.quads.iter().flatten())
            .chain(self.strokes.iter().flatten())
            .chain(self.line.iter().flatten())
            .chain(self.replaces.iter().flat_map(|old| &old.area))
            .chain([&self.width, &self.font_size, &self.text_width]);
        let sizes = [self.quads.len(), self.strokes.len(), self.text.len()];
        let own = self.own.iter().flat_map(|own| &own.lines);
        let points: usize = self.strokes.iter().map(Vec::len).sum();
        let points = points + own.map(|line| line.len() + 1).sum::<usize>();
        let is_shape_there = match self.kind {
            Kind::Highlight | Kind::Underline | Kind::StrikeThrough => !self.quads.is_empty(),
            Kind::Drawing => {
                !self.strokes.is_empty()
                    && (self.strokes.iter()).all(|s| s.len() >= 2 && s.len().is_multiple_of(2))
            }
            Kind::Line | Kind::Arrow => self.line.is_some(),
            Kind::Stamp => self.lines.len() == 1,
            Kind::Image => self.image.is_some(),
            Kind::Other | Kind::Hidden => false,
            _ => true,
        };
        let [left, bottom, right, top] = self.rect;
        if !self.is_own() {
            Some("its id is not one of PhReader")
        } else if !numbers.into_iter().all(|n| n.abs() <= FARTHEST) {
            Some("a number is too large")
        } else if points > MOST || sizes.into_iter().any(|size| size > MOST) {
            Some("it is too long")
        } else if left >= right || bottom >= top {
            Some("it has no space")
        } else if !is_shape_there {
            Some("its shape is missing")
        } else if (self.replaces.is_some() || self.own.is_some())
            && (self.kind != Kind::TextBox || self.replaces.is_none())
        {
            Some("it cannot stand for words")
        } else if color_parts(&self.color).is_none()
            || (self.fill.as_deref()).is_some_and(|fill| color_parts(fill).is_none())
        {
            Some("its colour is not known")
        } else {
            None
        }
    }
}

/// Reads a colour such as `#ffe36e` as red, green and blue from 0 to 1.
pub fn color_parts(color: &str) -> Option<[f64; 3]> {
    let digits = color.strip_prefix('#').filter(|digits| digits.len() == 6)?;
    let number = u32::from_str_radix(digits, 16).ok()?;
    Some([number >> 16, number >> 8, number].map(|part| f64::from(part & 0xff) / 255.0))
}

/// Writes red, green and blue from 0 to 1 as in `#ffe36e`.
pub fn color_name(parts: [f64; 3]) -> String {
    let [red, green, blue] = parts.map(|part| (part.clamp(0.0, 1.0) * 255.0).round() as u8);
    format!("#{red:02x}{green:02x}{blue:02x}")
}
