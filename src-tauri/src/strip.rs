//! Place de la bande transparente où vit la créature.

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
