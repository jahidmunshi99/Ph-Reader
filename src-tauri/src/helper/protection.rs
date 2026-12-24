//! The protection of a file: its passwords and what its author allows. Reads it, and says how the new
//! version is protected.

use qpdf::{
    EncryptionParams, EncryptionParamsR6, PrintPermission, QPdf, QPdfDictionary, QPdfObjectLike,
    QPdfScalar, QPdfWriter,
};
use serde::{Deserialize, Serialize};

use super::reading::{dictionary, name};
use super::{Failure, Input, Problem, open, writing::wrong};

/// More bytes of a password do not count, so two long ones could be the same.
const LONGEST_PASSWORD: usize = 127;

// What the bits of `/P` allow, counted from 1 as in the PDF standard.
const PRINT: i64 = 1 << 2;
const CHANGE: i64 = 1 << 3;
const COPY: i64 = 1 << 4;
const COMMENT: i64 = 1 << 5;
const FILL: i64 = 1 << 8;
const ARRANGE: i64 = 1 << 10;
const PRINT_WELL: i64 = 1 << 11;
const EVERYTHING: i64 = PRINT | CHANGE | COPY | COMMENT | FILL | ARRANGE | PRINT_WELL;

/// What the author allows. Programs are asked to follow it; nothing forces them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Permissions {
    /// Printing.
    pub print: bool,
    /// Taking out text, pictures and pages.
    pub copy: bool,
    /// Comments and marks.
    pub comment: bool,
    /// Filling in forms. Who may comment may do this too.
    pub fill: bool,
    /// Changing the content and the order of the pages.
    pub change: bool,
}

impl Permissions {
    fn is_everything(self) -> bool {
        self.print && self.copy && self.comment && self.fill && self.change
    }
}

/// How a file is encrypted.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Encryption {
    /// Not at all.
    None,
    /// RC4, which can be broken today.
    Rc4,
    /// AES with 128 bits.
    Aes128,
    /// AES with 256 bits.
    Aes256,
    /// In a way that is not known here.
    Other,
}

/// What is known about the protection of a file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Protection {
    /// How it is encrypted.
    pub encryption: Encryption,
    /// Whether it opens only with a password.
    pub needs_password: bool,
    /// What its author allows.
    pub permissions: Permissions,
    /// Whether the password was the one for the permissions.
    pub is_owner: bool,
    /// Whether who knows the password may protect it in another way.
    pub may_change: bool,
}

/// How a new version is protected.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wanted {
    /// The password that opens it, when it needs one.
    pub password: Option<String>,
    /// What is allowed.
    pub permissions: Permissions,
    /// The password for changing the permissions. Needed when something is not allowed.
    pub owner_password: Option<String>,
}

/// Reads the protection of a file that was opened with `input`.
pub(super) fn read(pdf: &QPdf, input: &Input) -> Result<Protection, Failure> {
    let encrypt = pdf
        .get_trailer()
        .and_then(|trailer| dictionary(&trailer, "/Encrypt"));
    let Some(encrypt) = encrypt.filter(|_| pdf.is_encrypted()) else {
        return Ok(Protection {
            encryption: Encryption::None,
            needs_password: false,
            permissions: permissions(EVERYTHING),
            is_owner: true,
            may_change: true,
        });
    };
    let without = Input {
        password: None,
        ..input.clone()
    };
    let needs_password = match open(&without) {
        Ok(_) => false,
        Err(failure) if matches!(failure.problem, Problem::Password) => true,
        Err(failure) => return Err(failure),
    };
    let bits = number(&encrypt, "/P");
    let password = input.password.as_deref().unwrap_or_default();
    // The password for opening is empty here, so one that fits must be the other one.
    let is_owner = !password.is_empty() && (!needs_password || !opens_alone(&encrypt, password));
    Ok(Protection {
        encryption: encryption(&encrypt),
        needs_password,
        permissions: permissions(bits),
        is_owner,
        may_change: is_owner || bits & EVERYTHING == EVERYTHING,
    })
}

/// Prepares the new version. Checks first that the password allows that and that the wish makes sense.
pub(super) fn apply(
    pdf: &QPdf,
    input: &Input,
    wanted: &Wanted,
    writer: &mut QPdfWriter,
) -> Result<(), Failure> {
    if !read(pdf, input)?.may_change {
        let detail = "the password for the permissions is needed";
        return Err(Failure::new(Problem::Password, detail));
    }
    let given = [&wanted.password, &wanted.owner_password];
    let is_wrong = |password: &String| {
        password.is_empty() || password.len() > LONGEST_PASSWORD || password.contains('\0')
    };
    if given.into_iter().flatten().any(is_wrong) {
        return Err(wrong("a password that cannot be used"));
    }
    let allowed = wanted.permissions;
    let user_password = wanted.password.clone().unwrap_or_default();
    let owner_password = if allowed.is_everything() {
        if user_password.is_empty() {
            writer.preserve_encryption(false);
            return Ok(());
        }
        // Nothing is kept from anyone who can open it.
        user_password.clone()
    } else {
        let password = wanted.owner_password.clone();
        password
            .filter(|password| *password != user_password)
            .ok_or_else(|| wrong("the permissions need a password of their own"))?
    };
    writer.encryption_params(EncryptionParams::R6(EncryptionParamsR6 {
        user_password,
        owner_password,
        // Screen readers may always read.
        allow_accessibility: true,
        allow_extract: allowed.copy,
        allow_assemble: allowed.change,
        allow_annotate_and_form: allowed.comment,
        allow_form_filling: allowed.fill || allowed.comment,
        allow_modify_other: allowed.change,
        allow_print: if allowed.print {
            PrintPermission::Full
        } else {
            PrintPermission::None
        },
        encrypt_metadata: true,
    }));
    Ok(())
}

/// Checks that a file that was written is protected as wanted.
pub(super) fn check(written: &QPdf, input: &Input, wanted: &Wanted) -> Result<(), Failure> {
    let found = read(written, input)?;
    let mut permissions = wanted.permissions;
    permissions.fill |= permissions.comment;
    let is_plain = wanted.password.is_none() && permissions.is_everything();
    let encryption = if is_plain {
        Encryption::None
    } else {
        Encryption::Aes256
    };
    if found.encryption == encryption
        && found.needs_password == wanted.password.is_some()
        && found.permissions == permissions
    {
        Ok(())
    } else {
        let detail = "the new file is protected in another way";
        Err(Failure::new(Problem::NotValid, detail))
    }
}

fn permissions(bits: i64) -> Permissions {
    let may = |bit: i64| bits & bit != 0;
    Permissions {
        print: may(PRINT),
        copy: may(COPY),
        comment: may(COMMENT),
        fill: may(FILL) || may(COMMENT),
        change: may(CHANGE),
    }
}

fn number(from: &QPdfDictionary, key: &str) -> i64 {
    from.get(key)
        .map_or(0, |value| QPdfScalar::from(value).as_i64())
}

fn encryption(encrypt: &QPdfDictionary) -> Encryption {
    match number(encrypt, "/V") {
        1..=3 => Encryption::Rc4,
        4 | 5 => {
            let filter = dictionary(encrypt, "/CF")
                .and_then(|filters| dictionary(&filters, &name(encrypt, "/StmF")));
            match filter.map(|filter| name(&filter, "/CFM")).as_deref() {
                Some("/V2") => Encryption::Rc4,
                Some("/AESV2") => Encryption::Aes128,
                Some("/AESV3") => Encryption::Aes256,
                _ => Encryption::Other,
            }
        }
        _ => Encryption::Other,
    }
}

/// Tells if a password that fits is the one for opening. Since AES-256 that one is checked without the
/// other, so it must still fit when the entries of the other one are gone. In older files both belong
/// together; then this says yes, and the permissions stay as they are.
fn opens_alone(encrypt: &QPdfDictionary, password: &str) -> bool {
    if number(encrypt, "/V") != 5 {
        return true;
    }
    let text = |key: &str| {
        let value = encrypt.get(key).map(|value| value.as_binary_string());
        let bytes = value.unwrap_or_default();
        let hex: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
        format!("{key} <{hex}>")
    };
    let nothing = "00".repeat(48);
    let kept = ["/U", "/UE", "/OE", "/Perms"].map(text).join(" ");
    let objects = [
        "<< /Type /Catalog /Pages 2 0 R >>".to_owned(),
        "<< /Type /Pages /Kids [] /Count 0 >>".to_owned(),
        format!(
            "<< /Filter /Standard /V 5 /R {} /Length 256 /P {} /O <{nothing}> {kept} \
             /CF << /StdCF << /CFM /AESV3 /AuthEvent /DocOpen /Length 32 >> >> \
             /StmF /StdCF /StrF /StdCF >>",
            number(encrypt, "/R"),
            number(encrypt, "/P"),
        ),
    ];
    let mut file = "%PDF-1.7\n".to_owned();
    let mut table = "xref\n0 4\n0000000000 65535 f \n".to_owned();
    for (object, id) in objects.iter().zip(1..) {
        table += &format!("{:010} 00000 n \n", file.len());
        file += &format!("{id} 0 obj\n{object}\nendobj\n");
    }
    let start = file.len();
    file += &format!(
        "{table}trailer\n<< /Size 4 /Root 1 0 R /Encrypt 3 0 R /ID [<00> <00>] >>\n\
         startxref\n{start}\n%%EOF\n"
    );
    QPdf::read_from_memory_encrypted(file, password).is_ok()
}
