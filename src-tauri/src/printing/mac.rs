//! The paper of the macOS print window. Tauri opens that window with the print settings that all of
//! the app shares, so what is written there is already chosen when it opens.
//!
//! Call these functions on the main thread.

use objc2_app_kit::{NSPaperOrientation, NSPrintInfo};
use objc2_foundation::NSSize;

/// Gives the width and height of the paper that is chosen now, in points, upright.
pub fn paper() -> (f64, f64) {
    let NSSize { width, height } = NSPrintInfo::sharedPrintInfo().paperSize();
    (width.min(height), width.max(height))
}

/// Chooses the paper.
///
/// `width` and `height` are its size in points as the pages lie on it: a wide paper is turned.
pub fn choose_paper(width: f64, height: f64) {
    let info = NSPrintInfo::sharedPrintInfo();
    // The size belongs to the direction, so the direction comes first.
    info.setOrientation(NSPaperOrientation::Portrait);
    info.setPaperSize(NSSize::new(width.min(height), width.max(height)));
    if width > height {
        info.setOrientation(NSPaperOrientation::Landscape);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_print_window_gets_the_chosen_paper() {
        choose_paper(842.0, 595.0);
        let info = NSPrintInfo::sharedPrintInfo();
        assert_eq!(info.orientation(), NSPaperOrientation::Landscape);
        let size = info.paperSize();
        assert!(size.width > size.height, "{size:?}");
        assert_eq!(paper(), (595.0, 842.0));
        choose_paper(612.0, 792.0);
        assert_eq!(info.orientation(), NSPaperOrientation::Portrait);
        assert_eq!(paper(), (612.0, 792.0));
    }
}
