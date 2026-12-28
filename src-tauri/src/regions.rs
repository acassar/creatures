use serde::Deserialize;

/// Rectangle cliquable, en pixels CSS de la fenêtre.
#[derive(Clone, Copy, Debug, Deserialize)]
pub struct Region {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

pub fn hit(regions: &[Region], x: f64, y: f64) -> bool {
    regions
        .iter()
        .any(|r| x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ne_capte_que_l_interieur_des_zones() {
        let r = [Region {
            x: 10.0,
            y: 10.0,
            w: 5.0,
            h: 5.0,
        }];
        assert!(hit(&r, 10.0, 14.9));
        assert!(!hit(&r, 15.0, 12.0));
        assert!(!hit(&[], 0.0, 0.0));
    }
}
