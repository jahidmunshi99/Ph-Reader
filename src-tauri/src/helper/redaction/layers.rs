//! Which layers of a document are hidden when it is opened.

use std::collections::HashSet;

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType};

use super::super::reading::{ObjectId, array, dictionary, id_of, name};

/// The hidden layers.
pub(super) struct Layers(HashSet<ObjectId>);

impl Layers {
    pub fn of(pdf: &QPdf) -> Self {
        let all = pdf
            .get_root()
            .and_then(|root| dictionary(&root, "/OCProperties"));
        let usual = all.as_ref().and_then(|all| dictionary(all, "/D"));
        let list = |from: Option<&QPdfDictionary>, key: &str| -> Vec<ObjectId> {
            let list = from.and_then(|from| array(from, key));
            let list = list.iter().flat_map(|list| list.iter());
            list.map(|layer| id_of(&layer)).collect()
        };
        let mut hidden = HashSet::new();
        if let Some(usual) = &usual {
            if name(usual, "/BaseState") == "/OFF" {
                hidden.extend(list(all.as_ref(), "/OCGs"));
                for layer in list(Some(usual), "/ON") {
                    hidden.remove(&layer);
                }
            }
            hidden.extend(list(Some(usual), "/OFF"));
        }
        Self(hidden)
    }

    /// Whether something with this layer, or this group of layers, is hidden.
    pub fn is_hidden(&self, layer: &QPdfObject) -> bool {
        if layer.get_type() != QPdfObjectType::Dictionary {
            return false;
        }
        let about = QPdfDictionary::from(layer.clone());
        if name(&about, "/Type") != "/OCMD" {
            return self.0.contains(&id_of(layer));
        }
        let Some(layers) = about.get("/OCGs") else {
            return false;
        };
        let layers: Vec<_> = if layers.get_type() == QPdfObjectType::Array {
            QPdfArray::from(layers).iter().collect()
        } else {
            vec![layers]
        };
        let mut hidden = layers.iter().map(|layer| self.0.contains(&id_of(layer)));
        if layers.is_empty() {
            return false;
        }
        match name(&about, "/P").as_str() {
            "/AllOn" => hidden.any(|is_hidden| is_hidden),
            "/AnyOff" => !hidden.any(|is_hidden| is_hidden),
            "/AllOff" => !hidden.all(|is_hidden| is_hidden),
            _ => hidden.all(|is_hidden| is_hidden),
        }
    }
}
