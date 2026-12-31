//! Prints into a PDF file on Windows, with the printer "Microsoft Print to PDF" that comes with it. It
//! runs only where `PH_PRINT_TESTS` is set, because that printer can be removed.
#![cfg(windows)]
// A failed step is a failed test.
#![allow(clippy::unwrap_used, clippy::panic)]

use std::path::Path;

use ph_reader_lib::printing::{self, Press, Sheet, Sides, State, Ticket};

const PRINTER: &str = "Microsoft Print to PDF";
/// Numbers of Windows for A4 and A5.
const A4: i16 = 9;
const A5: i16 = 11;

fn is_wanted() -> bool {
    std::env::var_os("PH_PRINT_TESTS").is_some()
}

fn ticket(paper: i16, output: &Path) -> Ticket {
    Ticket {
        printer: PRINTER.into(),
        paper,
        copies: 1,
        sides: Sides::One,
        is_gray: false,
        title: "Test of PhReader".into(),
        output: Some(output.to_owned()),
    }
}

/// A sheet with a black frame along its edges, `inset` pixels away from them.
fn sheet(width: u32, height: u32, is_turned: bool, inset: u32) -> Sheet {
    let mut pixels = Vec::new();
    for y in 0..height {
        for x in 0..width {
            let edge = x.min(y).min(width - 1 - x).min(height - 1 - y);
            let is_frame = (inset..inset + 20).contains(&edge);
            let shade = if is_frame { 0 } else { 255 };
            pixels.extend([shade, shade, shade, 255]);
        }
    }
    Sheet::new(width, height, is_turned, pixels).unwrap()
}

/// Reads the size of every page, in points. The driver writes the pages without packing them.
fn sizes(file: &Path) -> Vec<[f64; 2]> {
    let text = String::from_utf8_lossy(&std::fs::read(file).unwrap()).into_owned();
    let boxes = text.split("/MediaBox").skip(1);
    boxes
        .map(|rest| {
            let inside = rest.split(['[', ']']).nth(1).unwrap();
            let numbers: Vec<f64> = inside
                .split_whitespace()
                .map(|number| number.parse().unwrap())
                .collect();
            [numbers[2], numbers[3]]
        })
        .collect()
}

/// The spooler writes the file after the job has ended.
fn wait_for(file: &Path) {
    let mut before = 0;
    for _ in 0..60 {
        std::thread::sleep(std::time::Duration::from_millis(500));
        let length = std::fs::metadata(file).map_or(0, |about| about.len());
        if length > 0 && length == before {
            return;
        }
        before = length;
    }
    panic!("no file was printed");
}

#[test]
fn knows_the_printer_and_its_paper() {
    if !is_wanted() {
        return;
    }
    let printers = printing::printers().unwrap();
    println!("{printers:#?}");
    let printer = printers.iter().find(|printer| printer.name == PRINTER);
    assert_eq!(printer.unwrap().state, State::Ready);

    let abilities = printing::abilities(PRINTER, Some(A4)).unwrap();
    println!("{abilities:#?}");
    assert_eq!(abilities.paper, A4);
    let paper = abilities.papers.iter().find(|paper| paper.id == A4);
    let paper = paper.unwrap();
    assert!(paper.name.contains("A4"));
    assert!((paper.width - 595.3).abs() < 1.0 && (paper.height - 841.9).abs() < 1.0);
    assert!(abilities.margins.left < 72.0);
    // A paper that it does not have gives the usual one.
    let usual = printing::abilities(PRINTER, None).unwrap().paper;
    let unknown = printing::abilities(PRINTER, Some(-1)).unwrap().paper;
    assert_eq!(unknown, usual);
}

#[test]
fn prints_upright_and_turned_sheets_on_the_chosen_paper() {
    if !is_wanted() {
        return;
    }
    let folder = tempfile::tempdir().unwrap();
    for (paper, short, long) in [(A4, 595.0, 842.0), (A5, 420.0, 595.0)] {
        let file = folder.path().join(format!("{paper}.pdf"));
        let press = Press::default();
        let job = press.start(ticket(paper, &file)).unwrap().unwrap();
        press.print(job, sheet(1240, 1754, false, 100)).unwrap();
        press.print(job, sheet(1754, 1240, true, 100)).unwrap();
        press.print(job, sheet(1240, 1754, false, 100)).unwrap();
        press.finish(job).unwrap();
        assert!(press.finish(job).is_err(), "it has ended");
        wait_for(&file);
        if let Some(kept) = std::env::var_os("PH_PRINT_KEEP") {
            std::fs::create_dir_all(&kept).unwrap();
            std::fs::copy(&file, Path::new(&kept).join(format!("printed-{paper}.pdf"))).unwrap();
        }
        let sizes = sizes(&file);
        println!("{sizes:?}");
        assert_eq!(sizes.len(), 3);
        for ([width, height], [wanted_width, wanted_height]) in
            sizes
                .iter()
                .zip([[short, long], [long, short], [short, long]])
        {
            assert!((width - wanted_width).abs() < 3.0, "{sizes:?}");
            assert!((height - wanted_height).abs() < 3.0, "{sizes:?}");
        }
    }
}

#[test]
fn a_stopped_job_and_a_new_one_do_not_mix() {
    if !is_wanted() {
        return;
    }
    let folder = tempfile::tempdir().unwrap();
    let press = Press::default();
    let first = folder.path().join("first.pdf");
    let job = press.start(ticket(A4, &first)).unwrap().unwrap();
    press.print(job, sheet(200, 300, false, 10)).unwrap();
    press.stop(job);
    assert!(press.print(job, sheet(200, 300, false, 10)).is_err());

    let second = folder.path().join("second.pdf");
    let next = press.start(ticket(A4, &second)).unwrap().unwrap();
    assert_ne!(job, next);
    press.stop(job);
    press.print(next, sheet(200, 300, false, 10)).unwrap();
    press.finish(next).unwrap();
    wait_for(&second);
}
