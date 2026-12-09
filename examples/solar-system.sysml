package SolarSystem {
    part def CelestialBody;
    part def SolarSystemModel;

    part solarSystem : SolarSystemModel {
        attribute geometry = "group";
        part sun : CelestialBody {
            attribute geometry = "sphere";
            attribute radius = 2.4;
            attribute color = "#FDB813";
        }

        part earth : CelestialBody {
            attribute geometry = "sphere";
            attribute radius = 0.75;
            attribute color = "#2D6CDF";
            attribute orbitRadius = 7.5;
            attribute orbitPeriod = 24.0;
            attribute rotationPeriod = 5.0;

            part moon : CelestialBody {
                attribute geometry = "sphere";
                attribute radius = 0.22;
                attribute color = "#C7CCD8";
                attribute orbitRadius = 1.4;
                attribute orbitPeriod = 4.0;
                attribute rotationPeriod = 3.0;
            }
        }
    }
}
