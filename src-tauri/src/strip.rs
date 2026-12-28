//! Place de la bande transparente où vivent les créatures.

/// Hauteur de la bande, en pixels logiques.
const HEIGHT: f64 = 640.0;

/// Rectangle en pixels physiques.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

/// Toute la largeur de la zone de travail, collée en bas.
pub fn place(work: Area, scale: f64) -> Area {
    let height = ((HEIGHT * scale) as u32).min(work.height);
    Area {
        x: work.x,
        y: work.y + (work.height - height) as i32,
        width: work.width,
        height,
    }
}

/// Le bas d'un moniteur dans la fenêtre, en pixels physiques.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Floor {
    pub left: i32,
    pub width: u32,
    /// Hauteur au-dessus du bas de la fenêtre.
    pub lift: i32,
}

/// Une seule bande couvrant les moniteurs côte à côte, et le sol de chacun, de
/// gauche à droite. Le premier de `works` est le principal ; un moniteur placé
/// au-dessus ou au-dessous d'un autre déjà pris est laissé de côté.
pub fn span(works: &[Area], scale: f64) -> Option<(Area, Vec<Floor>)> {
    let right = |a: &Area| a.x + a.width as i32;
    let bottom = |a: &Area| a.y + a.height as i32;
    let mut kept: Vec<Area> = Vec::new();
    for a in works {
        // Plus d'à moitié recouvert en largeur : il est empilé, pas à côté.
        let stacked = kept.iter().any(|k| {
            let shared = right(a).min(right(k)) - a.x.max(k.x);
            shared > a.width.min(k.width) as i32 / 2
        });
        if !stacked {
            kept.push(*a);
        }
    }
    kept.sort_by_key(|a| a.x);
    let strips: Vec<Area> = kept.iter().map(|a| place(*a, scale)).collect();
    let x = strips.first()?.x;
    let y = strips.iter().map(|a| a.y).min()?;
    let end = strips.iter().map(right).max()?;
    let low = strips.iter().map(bottom).max()?;
    let floors = strips
        .iter()
        .map(|a| Floor {
            left: a.x - x,
            width: a.width,
            lift: low - bottom(a),
        })
        .collect();
    let window = Area {
        x,
        y,
        width: (end - x) as u32,
        height: (low - y) as u32,
    };
    Some((window, floors))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn colle_la_bande_en_bas_de_l_ecran() {
        // Second écran à gauche du principal, à 150 %.
        let work = Area {
            x: -2560,
            y: 0,
            width: 2560,
            height: 1380,
        };
        let wanted = Area {
            y: 420,
            height: 960,
            ..work
        };
        assert_eq!(place(work, 1.5), wanted);
    }

    #[test]
    fn couvre_deux_moniteurs_cote_a_cote() {
        let main = Area {
            x: 0,
            y: 0,
            width: 1920,
            height: 1040,
        };
        let left = Area {
            x: -1280,
            y: 200,
            width: 1280,
            height: 984,
        };
        let above = Area {
            x: 0,
            y: -1080,
            width: 1920,
            height: 1040,
        };
        let (window, floors) = span(&[main, left, above], 1.0).unwrap();
        assert_eq!(
            window,
            Area {
                x: -1280,
                y: 400,
                width: 3200,
                height: 784
            }
        );
        assert_eq!(
            floors,
            vec![
                Floor {
                    left: 0,
                    width: 1280,
                    lift: 0
                },
                Floor {
                    left: 1280,
                    width: 1920,
                    lift: 144
                },
            ]
        );
    }

    #[test]
    fn ne_depasse_pas_un_petit_ecran() {
        let work = Area {
            x: 0,
            y: 0,
            width: 800,
            height: 600,
        };
        assert_eq!(place(work, 1.0), work);
    }
}
