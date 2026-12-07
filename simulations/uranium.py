
from math import exp, log

# Constantes physiques
T_HALF_U235 = 703.8  # Ma


def decroissance_u235(
    teneur_pct,
    masse_uranium_kg=100.0,
    temps_max_ma=2500.0,
    points=400,
):
    """
    Calcule la décroissance radioactive de l'U-235.

    Paramètres
    ----------
    teneur_pct : float
        Teneur massique initiale en U-235 (%).
    masse_uranium_kg : float
        Masse initiale totale d'uranium (kg).
    temps_max_ma : float
        Durée de simulation (millions d'années).
    points : int
        Nombre de points de calcul.

    Retour
    ------
    t : list[float]
        Temps (Ma).
    m : list[float]
        Masse d'U-235 (kg).
    """

    if not 0 <= teneur_pct <= 100:
        raise ValueError("Teneur hors de [0, 100] %")
    if points < 2:
        raise ValueError("Il faut au moins deux points")

    m0 = masse_uranium_kg * teneur_pct / 100
    lam = log(2) / T_HALF_U235

    t = [
        i * temps_max_ma / (points - 1)
        for i in range(points)
    ]

    m = [m0 * exp(-lam * ti) for ti in t]

    return t, m


if __name__ == "__main__":
    t, m = decroissance_u235(3.5)

    print(f"Masse initiale : {m[0]:.4f} kg")
    print(f"Masse finale : {m[-1]:.4f} kg")

