# Onafhankelijke numerieke integratie van M1

Uitgevoerd in Python 3.13.5, NumPy 2.3.5 en SciPy 1.17.0. De onafhankelijke implementatie gebruikt alleen beide gepinde ontwikkel-CSV's. Voor beide priors is de posterior genormaliseerd met tensor-Gauss-Legendre-kwadratuur op de eenheidskubus (24, 48 en 80 knopen per dimensie). Op orde 80: 512.000 evaluaties per prior. Gemiddelden en lognormalisatie verschillen minder dan 1e-5 tussen orde 48 en 80; kwantielen zijn geïnterpoleerd op de knopen. Geen onafhankelijk empirisch bewijs. `quadrature_m1.py` krijgt de tijdelijke map met de originele WP3-CSV's (namen ou.csv en bovy.csv) en de uitvoermap als argumenten.

De M1-NUTS-tegenproef wordt vóór het bekijken van de NUTS-uitkomsten vastgelegd: per prior en parameter moeten gemiddelde en standaardafwijking binnen vijf geschatte Monte Carlo-standaardfouten plus 1e-5 van de kwadratuur liggen. Dit is een numerieke implementatiecontrole, geen statistische dekkingstoets. Ook als M1 slaagt, bewijst dat niet dat M2–M4 geconvergeerd zijn. Zie `../postprocess.py`.

Code SHA256 958e505b7577364fc06879bdf64301e0462853f9edcfbeae89cb0a17fd3d4ce1. Gecomprimeerde uitvoer SHA256 61a565fd62d95cdbc317310efa9db415b43fdfed014c47c4b33d3aa75ad45af0. Originele JSON SHA256 574d48ea1a7d25c65a4eca76c20ee68048d2650520a86b847c5f491795aa766f.
