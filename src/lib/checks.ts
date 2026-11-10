export const BIKE_CHECKS = [
  { id: "frame", label: "Okvir in vilice pregledani za poškodbe" },
  { id: "brakes", label: "Zavore in varnostni elementi delujejo" },
  { id: "wheels", label: "Kolesa, pnevmatike in osi preverjeni" },
  { id: "drivetrain", label: "Pogon, menjalnik in gibljivi deli delujejo" },
  { id: "setup", label: "Pedala, oprema in nastavitve preverjeni" },
  { id: "clean", label: "Očiščeno in pripravljeno za naslednji test" },
] as const;

export const EVENT_CHECKS = [
  { id: "structure", label: "Konstrukcija, nosilci in stabilnost preverjeni" },
  { id: "fabric", label: "Platno, tisk in površine pregledani" },
  { id: "fixtures", label: "Pritrdilni elementi, uteži in varovala na mestu" },
  { id: "parts", label: "Vsi sestavni deli in dodatki so prisotni" },
  { id: "dry", label: "Očiščeno in posušeno" },
  { id: "packed", label: "Zapakirano in označeno" },
] as const;

export const checksFor = (type: "bike" | "event") => (type === "event" ? EVENT_CHECKS : BIKE_CHECKS);
